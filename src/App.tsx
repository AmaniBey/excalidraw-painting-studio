import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BookOpen, Radio, Share2 } from 'lucide-react';
import {
  type Bounds,
  type ExcalidrawElement,
  type HandleType,
  type LaserPoint,
  type ToolDefaults,
  type ToolType,
  type Viewport,
} from './types/excalidraw';
import {
  elementsInMarquee,
  findElementAtPosition,
  getElementBounds,
  hitTestTransformHandles,
  normalizePointsElement,
  normalizeRect,
  resizeElement,
  screenToScene,
  snapToGrid,
  zoomAtPoint,
} from './engine/geometry';
import {
  bringForward,
  bringToFront,
  bumpElementVersion,
  createElement,
  duplicateElements,
  expandSelectionWithGroups,
  exportToExcalidrawJSON,
  flipElementsHorizontal,
  flipElementsVertical,
  groupElements,
  mergeRemoteElements,
  parseExcalidrawJSON,
  sendBackward,
  sendToBack,
  ungroupElements,
} from './engine/sceneOps';
import {
  adaptColorForTheme,
  computeRotationAngle,
  getCursorForHandle,
  getFontCSS,
  measureTextDimensions,
  renderScene,
} from './engine/renderer';
import type { LibraryItem } from './engine/libraryPresets';
import { useCollaboration } from './collab/useCollaboration';
import { TopToolbar } from './components/TopToolbar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { MainMenu } from './components/MainMenu';
import { CollaborationModal } from './components/CollaborationModal';
import { BottomBar } from './components/BottomBar';
import { ExportModal } from './components/ExportModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { LibraryDrawer } from './components/LibraryDrawer';
import { WelcomeOverlay } from './components/WelcomeOverlay';

const STORAGE_KEY = 'excalidraw_studio_scene_v1';

const DEFAULT_TOOL_PROPS: ToolDefaults = {
  strokeColor: '#1e1e1e',
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 1,
  opacity: 100,
  roundness: 'round',
  fontFamily: 'hand',
  fontSize: 20,
  textAlign: 'left',
  startArrowhead: 'none',
  endArrowhead: 'arrow',
};

type InteractionState =
  | { type: 'none' }
  | { type: 'panning'; startX: number; startY: number; origScrollX: number; origScrollY: number }
  | { type: 'creating'; elementId: string; originX: number; originY: number }
  | { type: 'freedraw'; elementId: string }
  | { type: 'dragging'; startSceneX: number; startSceneY: number; origElements: Map<string, ExcalidrawElement> }
  | { type: 'resizing'; handle: Exclude<HandleType, 'rotation'>; origElement: ExcalidrawElement }
  | { type: 'rotating'; origElement: ExcalidrawElement }
  | { type: 'marquee'; startX: number; startY: number }
  | { type: 'erasing'; erasedIds: Set<string> }
  | { type: 'laser' };

function loadInitialLocalScene(): {
  elements: ExcalidrawElement[];
  viewBackgroundColor: string;
  theme: 'light' | 'dark';
  gridSize: number | null;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        elements: Array.isArray(parsed.elements) ? parsed.elements : [],
        viewBackgroundColor:
          typeof parsed.viewBackgroundColor === 'string'
            ? parsed.viewBackgroundColor
            : '#ffffff',
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        gridSize: typeof parsed.gridSize === 'number' ? parsed.gridSize : null,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    elements: [],
    viewBackgroundColor: '#ffffff',
    theme: 'light',
    gridSize: null,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialLocalScene(), []);

  const [elements, setElements] = useState<ExcalidrawElement[]>(initial.elements);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTool, setActiveTool] = useState<ToolType>('selection');
  const [toolLocked, setToolLocked] = useState(false);
  const [toolDefaults, setToolDefaults] = useState<ToolDefaults>(DEFAULT_TOOL_PROPS);
  const [viewport, setViewport] = useState<Viewport>({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(initial.theme);
  const [viewBackgroundColor, setViewBackgroundColor] = useState<string>(
    initial.viewBackgroundColor,
  );
  const [gridSize, setGridSize] = useState<number | null>(initial.gridSize);

  const [editingText, setEditingText] = useState<{
    id: string;
    value: string;
    isNew: boolean;
  } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Bounds | null>(null);
  const [laserPoints, setLaserPoints] = useState<LaserPoint[]>([]);
  const [spacePressed, setSpacePressed] = useState(false);
  const [hoverCursor, setHoverCursor] = useState<string>('default');

  const [collabOpen, setCollabOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const textOpenedAtRef = useRef<number>(0);
  const interactionRef = useRef<InteractionState>({ type: 'none' });

  // Refs synced to latest state for smooth event handlers & collaboration
  const elementsRef = useRef(elements);
  elementsRef.current = elements;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const viewBgRef = useRef(viewBackgroundColor);
  viewBgRef.current = viewBackgroundColor;

  // Undo / Redo stacks
  const historyRef = useRef<{
    past: ExcalidrawElement[][];
    future: ExcalidrawElement[][];
  }>({ past: [], future: [] });
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  const syncHistoryMeta = useCallback(() => {
    setHistoryMeta({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  }, []);

  const pushHistorySnapshot = useCallback(
    (snapshot: ExcalidrawElement[]) => {
      historyRef.current.past.push(snapshot.map((e) => ({ ...e })));
      if (historyRef.current.past.length > 60) {
        historyRef.current.past.shift();
      }
      historyRef.current.future = [];
      syncHistoryMeta();
    },
    [syncHistoryMeta],
  );

  // Collaboration hook
  const collab = useCollaboration({
    onRoomInit: (remoteElements, remoteBg) => {
      setElements((prev) => {
        // Merge in case local had unsaved shapes, or adopt server state
        return mergeRemoteElements(prev, remoteElements);
      });
      if (remoteBg) setViewBackgroundColor(remoteBg);
    },
    onRemoteElements: (remoteDelta) => {
      setElements((prev) => mergeRemoteElements(prev, remoteDelta));
    },
    onRemoteSceneReplace: (nextElements, remoteBg) => {
      setElements(nextElements);
      if (remoteBg) setViewBackgroundColor(remoteBg);
      setSelectedIds(new Set());
    },
    getInitialElements: () => elementsRef.current,
    getBackgroundColor: () => viewBgRef.current,
  });

  // Sync HTML .dark class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Persist local scene
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          elements: elements.filter((e) => !e.isDeleted),
          viewBackgroundColor,
          theme,
          gridSize,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [elements, viewBackgroundColor, theme, gridSize]);

  // Expose state attributes on body for deterministic inspection
  useEffect(() => {
    const activeCount = elements.filter((e) => !e.isDeleted).length;
    document.body.dataset.tool = activeTool;
    document.body.dataset.elementsCount = String(activeCount);
    document.body.dataset.selectedCount = String(selectedIds.size);
    document.body.dataset.zoom = String(Math.round(viewport.zoom * 100));
    document.body.dataset.theme = theme;
    document.body.dataset.room = collab.roomId || '';
    document.body.dataset.collabStatus = collab.status;
  }, [
    activeTool,
    elements,
    selectedIds.size,
    viewport.zoom,
    theme,
    collab.roomId,
    collab.status,
  ]);

  const commitSceneUpdate = useCallback(
    (
      updater: (prev: ExcalidrawElement[]) => ExcalidrawElement[],
      changedIds?: string[],
      recordHistory = true,
    ) => {
      setElements((prev) => {
        if (recordHistory) pushHistorySnapshot(prev);
        const next = updater(prev);
        if (changedIds && changedIds.length > 0) {
          const changed = next.filter((e) => changedIds.includes(e.id));
          collab.broadcastElements(changed);
        } else {
          // Diff changed/new elements by version or updated timestamp
          const prevMap = new Map(prev.map((e) => [e.id, e]));
          const diff = next.filter((e) => {
            const old = prevMap.get(e.id);
            return !old || old.version !== e.version || old.updated !== e.updated;
          });
          if (diff.length > 0) collab.broadcastElements(diff);
        }
        return next;
      });
    },
    [collab, pushHistorySnapshot],
  );

  const handleUndo = useCallback(() => {
    if (historyRef.current.past.length === 0) return;
    const previous = historyRef.current.past.pop()!;
    historyRef.current.future.push(elementsRef.current);
    setElements(previous);
    setSelectedIds(new Set());
    syncHistoryMeta();
    collab.broadcastSceneReplace(previous, viewBgRef.current);
  }, [collab, syncHistoryMeta]);

  const handleRedo = useCallback(() => {
    if (historyRef.current.future.length === 0) return;
    const next = historyRef.current.future.pop()!;
    historyRef.current.past.push(elementsRef.current);
    setElements(next);
    setSelectedIds(new Set());
    syncHistoryMeta();
    collab.broadcastSceneReplace(next, viewBgRef.current);
  }, [collab, syncHistoryMeta]);

  // Canvas resize & render loop
  const [renderTick, setRenderTick] = useState(0);

  useEffect(() => {
    const updateSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      setRenderTick((t) => t + 1);
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Laser animation cleanup loop
  useEffect(() => {
    if (laserPoints.length === 0) return;
    const timer = window.requestAnimationFrame(() => {
      const now = Date.now();
      const filtered = laserPoints.filter((p) => now - p.timestamp < 950);
      if (filtered.length !== laserPoints.length || filtered.length > 0) {
        setLaserPoints(filtered);
      }
    });
    return () => window.cancelAnimationFrame(timer);
  }, [laserPoints]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderScene({
      canvas,
      elements,
      viewport,
      theme,
      viewBackgroundColor,
      gridSize,
      selectedIds,
      editingTextId: editingText?.id ?? null,
      marqueeRect,
      laserPoints,
      collaborators: collab.collaborators,
      onImageLoad: () => setRenderTick((t) => t + 1),
    });
  }, [
    elements,
    viewport,
    theme,
    viewBackgroundColor,
    gridSize,
    selectedIds,
    editingText?.id,
    marqueeRect,
    laserPoints,
    collab.collaborators,
    renderTick,
  ]);

  // Text editing commit
  const commitTextEditing = useCallback(
    (cancel = false) => {
      if (!editingText) return;
      const trimmed = editingText.value;
      const target = elementsRef.current.find((e) => e.id === editingText.id);
      if (!target) {
        setEditingText(null);
        return;
      }

      if (cancel && editingText.isNew) {
        setElements((prev) => prev.filter((e) => e.id !== editingText.id));
        setEditingText(null);
        return;
      }

      if (!trimmed.trim()) {
        if (editingText.isNew) {
          setElements((prev) => prev.filter((e) => e.id !== editingText.id));
        } else {
          commitSceneUpdate((prev) =>
            prev.map((e) =>
              e.id === editingText.id
                ? bumpElementVersion(e, { isDeleted: true })
                : e,
            ),
          );
        }
        setSelectedIds(new Set());
        setEditingText(null);
        if (!toolLocked) setActiveTool('selection');
        return;
      }

      const dims = measureTextDimensions(
        trimmed,
        target.fontFamily ?? toolDefaults.fontFamily,
        target.fontSize ?? toolDefaults.fontSize,
      );
      commitSceneUpdate((prev) =>
        prev.map((e) =>
          e.id === editingText.id
            ? bumpElementVersion(e, {
                text: trimmed,
                width: dims.width,
                height: dims.height,
              })
            : e,
        ),
      );
      setSelectedIds(new Set([editingText.id]));
      setEditingText(null);
      if (!toolLocked) setActiveTool('selection');
    },
    [commitSceneUpdate, editingText, toolDefaults.fontFamily, toolDefaults.fontSize, toolLocked],
  );

  useEffect(() => {
    if (editingText && textareaRef.current) {
      const el = textareaRef.current;
      requestAnimationFrame(() => {
        el.focus();
        el.selectionStart = editingText.value.length;
      });
    }
  }, [editingText?.id]);

  const startEditingTextElement = useCallback(
    (el: ExcalidrawElement, isNew: boolean) => {
      textOpenedAtRef.current = Date.now();
      setEditingText({
        id: el.id,
        value: el.text ?? '',
        isNew,
      });
    },
    [],
  );

  // Image insertion helper
  const insertImageDataURL = useCallback(
    (dataURL: string, atScene?: { x: number; y: number }) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 480;
        let w = img.naturalWidth || 240;
        let h = img.naturalHeight || 240;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const center =
          atScene ??
          screenToScene(
            window.innerWidth / 2,
            window.innerHeight / 2,
            viewportRef.current,
          );
        const newEl = createElement(
          'image',
          center.x - w / 2,
          center.y - h / 2,
          toolDefaults,
          {
            width: w,
            height: h,
            dataURL,
          },
        );
        commitSceneUpdate((prev) => [...prev, newEl], [newEl.id]);
        setSelectedIds(new Set([newEl.id]));
        setActiveTool('selection');
      };
      img.src = dataURL;
    },
    [commitSceneUpdate, toolDefaults],
  );

  const handleImageFile = useCallback(
    (file: File, atScene?: { x: number; y: number }) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          insertImageDataURL(reader.result, atScene);
        }
      };
      reader.readAsDataURL(file);
    },
    [insertImageDataURL],
  );

  // Property updates
  const handleUpdateProperties = useCallback(
    (patch: Partial<ExcalidrawElement>) => {
      setToolDefaults((prev) => ({
        ...prev,
        ...(patch.strokeColor !== undefined ? { strokeColor: patch.strokeColor } : {}),
        ...(patch.backgroundColor !== undefined ? { backgroundColor: patch.backgroundColor } : {}),
        ...(patch.fillStyle !== undefined ? { fillStyle: patch.fillStyle } : {}),
        ...(patch.strokeWidth !== undefined ? { strokeWidth: patch.strokeWidth } : {}),
        ...(patch.strokeStyle !== undefined ? { strokeStyle: patch.strokeStyle } : {}),
        ...(patch.roughness !== undefined ? { roughness: patch.roughness } : {}),
        ...(patch.opacity !== undefined ? { opacity: patch.opacity } : {}),
        ...(patch.roundness !== undefined ? { roundness: patch.roundness } : {}),
        ...(patch.fontFamily !== undefined ? { fontFamily: patch.fontFamily } : {}),
        ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
        ...(patch.textAlign !== undefined ? { textAlign: patch.textAlign } : {}),
        ...(patch.startArrowhead !== undefined ? { startArrowhead: patch.startArrowhead } : {}),
        ...(patch.endArrowhead !== undefined ? { endArrowhead: patch.endArrowhead } : {}),
      }));

      if (selectedIdsRef.current.size > 0) {
        commitSceneUpdate((prev) =>
          prev.map((el) => {
            if (!selectedIdsRef.current.has(el.id)) return el;
            const merged = { ...el, ...patch };
            if (el.type === 'text' && (patch.fontFamily || patch.fontSize)) {
              const dims = measureTextDimensions(
                merged.text ?? '',
                merged.fontFamily ?? 'hand',
                merged.fontSize ?? 20,
              );
              return bumpElementVersion(el, {
                ...patch,
                width: dims.width,
                height: dims.height,
              });
            }
            return bumpElementVersion(el, patch);
          }),
        );
      }
    },
    [commitSceneUpdate],
  );

  // Selection actions
  const handleDeleteSelected = useCallback(() => {
    if (selectedIdsRef.current.size === 0) return;
    const ids = new Set(selectedIdsRef.current);
    commitSceneUpdate(
      (prev) =>
        prev.map((el) =>
          ids.has(el.id) ? bumpElementVersion(el, { isDeleted: true }) : el,
        ),
      Array.from(ids),
    );
    setSelectedIds(new Set());
  }, [commitSceneUpdate]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIdsRef.current.size === 0) return;
    const sel = elementsRef.current.filter(
      (e) => selectedIdsRef.current.has(e.id) && !e.isDeleted,
    );
    if (sel.length === 0) return;
    const copies = duplicateElements(sel, 24);
    commitSceneUpdate(
      (prev) => [...prev, ...copies],
      copies.map((c) => c.id),
    );
    setSelectedIds(new Set(copies.map((c) => c.id)));
  }, [commitSceneUpdate]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      setViewBackgroundColor((bg) => {
        if (next === 'dark' && bg.toLowerCase() === '#ffffff') return '#121212';
        if (next === 'light' && bg.toLowerCase() === '#121212') return '#ffffff';
        return bg;
      });
      return next;
    });
  }, []);

  // Pointer handlers on Canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editingText) {
      commitTextEditing(false);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const screenX = e.clientX;
    const screenY = e.clientY;
    const scenePt = screenToScene(screenX, screenY, viewportRef.current);

    if (activeTool === 'text' && e.button === 0 && !spacePressed) {
      e.preventDefault();
      const existing = findElementAtPosition(
        elementsRef.current,
        scenePt.x,
        scenePt.y,
        viewportRef.current.zoom,
      );
      if (existing && existing.type === 'text') {
        startEditingTextElement(existing, false);
        return;
      }
      const newTextEl = createElement(
        'text',
        snapToGrid(scenePt.x, gridSize),
        snapToGrid(scenePt.y, gridSize),
        toolDefaults,
        {
          width: 140,
          height: (toolDefaults.fontSize || 20) * 1.4,
          text: '',
        },
      );
      setElements((prev) => [...prev, newTextEl]);
      startEditingTextElement(newTextEl, true);
      return;
    }

    canvas.setPointerCapture(e.pointerId);

    // Pan with hand tool, middle mouse button, or spacebar
    if (activeTool === 'hand' || e.button === 1 || spacePressed) {
      interactionRef.current = {
        type: 'panning',
        startX: screenX,
        startY: screenY,
        origScrollX: viewportRef.current.scrollX,
        origScrollY: viewportRef.current.scrollY,
      };
      setHoverCursor('grabbing');
      return;
    }

    if (e.button !== 0) return;

    if (activeTool === 'laser') {
      interactionRef.current = { type: 'laser' };
      setLaserPoints([{ x: scenePt.x, y: scenePt.y, timestamp: Date.now() }]);
      return;
    }

    if (activeTool === 'eraser') {
      const erased = new Set<string>();
      const hit = findElementAtPosition(
        elementsRef.current,
        scenePt.x,
        scenePt.y,
        viewportRef.current.zoom,
      );
      if (hit) erased.add(hit.id);
      interactionRef.current = { type: 'erasing', erasedIds: erased };
      if (hit) {
        commitSceneUpdate(
          (prev) =>
            prev.map((el) =>
              el.id === hit.id ? bumpElementVersion(el, { isDeleted: true }) : el,
            ),
          [hit.id],
        );
      }
      return;
    }

    if (activeTool === 'selection') {
      const selectedList = elementsRef.current.filter(
        (el) => !el.isDeleted && selectedIdsRef.current.has(el.id),
      );

      // 1. Check transform handles if single element is selected
      if (selectedList.length === 1) {
        const el = selectedList[0];
        const bounds = getElementBounds(el);
        const handle = hitTestTransformHandles(
          bounds,
          el.angle,
          scenePt.x,
          scenePt.y,
          viewportRef.current.zoom,
        );
        if (handle) {
          pushHistorySnapshot(elementsRef.current);
          if (handle === 'rotation') {
            interactionRef.current = {
              type: 'rotating',
              origElement: { ...el },
            };
          } else {
            interactionRef.current = {
              type: 'resizing',
              handle,
              origElement: {
                ...el,
                points: el.points ? el.points.map((p) => [...p] as [number, number]) : undefined,
              },
            };
          }
          return;
        }
      }

      // 2. Check element hit
      const hit = findElementAtPosition(
        elementsRef.current,
        scenePt.x,
        scenePt.y,
        viewportRef.current.zoom,
      );

      if (hit) {
        let nextSel: Set<string>;
        if (e.shiftKey) {
          nextSel = new Set(selectedIdsRef.current);
          if (nextSel.has(hit.id)) nextSel.delete(hit.id);
          else nextSel.add(hit.id);
        } else if (selectedIdsRef.current.has(hit.id)) {
          nextSel = new Set(selectedIdsRef.current);
        } else {
          nextSel = new Set([hit.id]);
        }
        nextSel = expandSelectionWithGroups(elementsRef.current, nextSel);
        setSelectedIds(nextSel);

        const origMap = new Map<string, ExcalidrawElement>();
        for (const el of elementsRef.current) {
          if (nextSel.has(el.id) && !el.isDeleted) {
            origMap.set(el.id, { ...el });
          }
        }
        pushHistorySnapshot(elementsRef.current);
        interactionRef.current = {
          type: 'dragging',
          startSceneX: scenePt.x,
          startSceneY: scenePt.y,
          origElements: origMap,
        };
        collab.broadcastCursor(scenePt, Array.from(nextSel));
        return;
      }

      // 3. Empty space -> Marquee
      if (!e.shiftKey) {
        setSelectedIds(new Set());
        collab.broadcastCursor(scenePt, []);
      }
      interactionRef.current = {
        type: 'marquee',
        startX: scenePt.x,
        startY: scenePt.y,
      };
      setMarqueeRect({ x: scenePt.x, y: scenePt.y, width: 0, height: 0 });
      return;
    }

    // Freedraw tool
    if (activeTool === 'freedraw') {
      pushHistorySnapshot(elementsRef.current);
      const sx = scenePt.x;
      const sy = scenePt.y;
      const el = createElement('freedraw', sx, sy, toolDefaults, {
        width: 1,
        height: 1,
        points: [[0, 0]],
      });
      setElements((prev) => [...prev, el]);
      interactionRef.current = { type: 'freedraw', elementId: el.id };
      return;
    }

    // Shape creation (rectangle, diamond, ellipse, arrow, line)
    if (
      activeTool === 'rectangle' ||
      activeTool === 'diamond' ||
      activeTool === 'ellipse' ||
      activeTool === 'arrow' ||
      activeTool === 'line'
    ) {
      pushHistorySnapshot(elementsRef.current);
      const sx = snapToGrid(scenePt.x, gridSize);
      const sy = snapToGrid(scenePt.y, gridSize);
      const el = createElement(activeTool, sx, sy, toolDefaults);
      setElements((prev) => [...prev, el]);
      setSelectedIds(new Set());
      interactionRef.current = {
        type: 'creating',
        elementId: el.id,
        originX: sx,
        originY: sy,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenX = e.clientX;
    const screenY = e.clientY;
    const scenePt = screenToScene(screenX, screenY, viewportRef.current);
    const inter = interactionRef.current;

    collab.broadcastCursor(scenePt, Array.from(selectedIdsRef.current));

    if (inter.type === 'panning') {
      const dx = (screenX - inter.startX) / viewportRef.current.zoom;
      const dy = (screenY - inter.startY) / viewportRef.current.zoom;
      setViewport((v) => ({
        ...v,
        scrollX: inter.origScrollX + dx,
        scrollY: inter.origScrollY + dy,
      }));
      return;
    }

    if (inter.type === 'laser') {
      setLaserPoints((prev) => [
        ...prev.slice(-48),
        { x: scenePt.x, y: scenePt.y, timestamp: Date.now() },
      ]);
      return;
    }

    if (inter.type === 'erasing') {
      const hit = findElementAtPosition(
        elementsRef.current,
        scenePt.x,
        scenePt.y,
        viewportRef.current.zoom,
      );
      if (hit && !inter.erasedIds.has(hit.id)) {
        inter.erasedIds.add(hit.id);
        commitSceneUpdate(
          (prev) =>
            prev.map((el) =>
              el.id === hit.id ? bumpElementVersion(el, { isDeleted: true }) : el,
            ),
          [hit.id],
          false,
        );
      }
      return;
    }

    if (inter.type === 'creating') {
      let curX = snapToGrid(scenePt.x, gridSize);
      let curY = snapToGrid(scenePt.y, gridSize);

      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== inter.elementId) return el;
          if (el.type === 'line' || el.type === 'arrow') {
            let dx = curX - inter.originX;
            let dy = curY - inter.originY;
            if (e.shiftKey) {
              const angle = Math.atan2(dy, dx);
              const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
              const len = Math.hypot(dx, dy);
              dx = Math.cos(snappedAngle) * len;
              dy = Math.sin(snappedAngle) * len;
            }
            const nextEl = bumpElementVersion(el, {
              x: inter.originX,
              y: inter.originY,
              points: [
                [0, 0],
                [dx, dy],
              ],
              width: Math.abs(dx),
              height: Math.abs(dy),
            });
            collab.broadcastElements([nextEl]);
            return nextEl;
          }

          let w = curX - inter.originX;
          let h = curY - inter.originY;
          if (e.shiftKey) {
            const side = Math.max(Math.abs(w), Math.abs(h));
            w = Math.sign(w || 1) * side;
            h = Math.sign(h || 1) * side;
          }
          const rect = normalizeRect(
            inter.originX,
            inter.originY,
            inter.originX + w,
            inter.originY + h,
          );
          const nextEl = bumpElementVersion(el, {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          });
          collab.broadcastElements([nextEl]);
          return nextEl;
        }),
      );
      return;
    }

    if (inter.type === 'freedraw') {
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== inter.elementId) return el;
          const pts = el.points ?? [[0, 0]];
          const relX = scenePt.x - el.x;
          const relY = scenePt.y - el.y;
          const last = pts[pts.length - 1];
          if (last && Math.hypot(relX - last[0], relY - last[1]) < 1.5) return el;
          const nextPts: [number, number][] = [...pts, [relX, relY]];
          const nextEl = bumpElementVersion(el, { points: nextPts });
          collab.broadcastElements([nextEl]);
          return nextEl;
        }),
      );
      return;
    }

    if (inter.type === 'dragging') {
      const dx = snapToGrid(scenePt.x - inter.startSceneX, gridSize);
      const dy = snapToGrid(scenePt.y - inter.startSceneY, gridSize);
      const updatedBatch: ExcalidrawElement[] = [];
      setElements((prev) =>
        prev.map((el) => {
          const orig = inter.origElements.get(el.id);
          if (!orig) return el;
          const next = bumpElementVersion(el, {
            x: orig.x + dx,
            y: orig.y + dy,
          });
          updatedBatch.push(next);
          return next;
        }),
      );
      if (updatedBatch.length > 0) collab.broadcastElements(updatedBatch);
      return;
    }

    if (inter.type === 'resizing') {
      const patch = resizeElement(
        inter.origElement,
        inter.handle,
        snapToGrid(scenePt.x, gridSize),
        snapToGrid(scenePt.y, gridSize),
        e.shiftKey,
      );
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== inter.origElement.id) return el;
          const next = bumpElementVersion(el, patch);
          collab.broadcastElements([next]);
          return next;
        }),
      );
      return;
    }

    if (inter.type === 'rotating') {
      const bounds = getElementBounds(inter.origElement);
      const angle = computeRotationAngle(bounds, scenePt.x, scenePt.y, e.shiftKey);
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== inter.origElement.id) return el;
          const next = bumpElementVersion(el, { angle });
          collab.broadcastElements([next]);
          return next;
        }),
      );
      return;
    }

    if (inter.type === 'marquee') {
      const rect = normalizeRect(inter.startX, inter.startY, scenePt.x, scenePt.y);
      setMarqueeRect(rect);
      const inside = elementsInMarquee(elementsRef.current, rect);
      const nextSel = expandSelectionWithGroups(
        elementsRef.current,
        new Set(inside.map((i) => i.id)),
      );
      setSelectedIds(nextSel);
      return;
    }

    // Idle hover cursor feedback
    if (spacePressed || activeTool === 'hand') {
      setHoverCursor('grab');
    } else if (activeTool === 'selection') {
      const selectedList = elementsRef.current.filter(
        (el) => !el.isDeleted && selectedIdsRef.current.has(el.id),
      );
      if (selectedList.length === 1) {
        const handle = hitTestTransformHandles(
          getElementBounds(selectedList[0]),
          selectedList[0].angle,
          scenePt.x,
          scenePt.y,
          viewportRef.current.zoom,
        );
        if (handle) {
          setHoverCursor(getCursorForHandle(handle));
          return;
        }
      }
      const hit = findElementAtPosition(
        elementsRef.current,
        scenePt.x,
        scenePt.y,
        viewportRef.current.zoom,
      );
      setHoverCursor(hit ? 'move' : 'default');
    } else if (activeTool === 'text') {
      setHoverCursor('text');
    } else if (activeTool === 'eraser') {
      setHoverCursor('cell');
    } else {
      setHoverCursor('crosshair');
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    const inter = interactionRef.current;
    interactionRef.current = { type: 'none' };

    if (inter.type === 'panning') {
      setHoverCursor(spacePressed || activeTool === 'hand' ? 'grab' : 'default');
      return;
    }

    if (inter.type === 'marquee') {
      setMarqueeRect(null);
      return;
    }

    if (inter.type === 'creating') {
      let discarded = false;
      setElements((prev) => {
        const target = prev.find((el) => el.id === inter.elementId);
        if (!target) return prev;
        if (target.width < 3 && target.height < 3) {
          discarded = true;
          historyRef.current.past.pop();
          syncHistoryMeta();
          return prev.filter((el) => el.id !== inter.elementId);
        }
        const normalized =
          target.type === 'line' || target.type === 'arrow'
            ? normalizePointsElement(target)
            : target;
        collab.broadcastElements([normalized]);
        return prev.map((el) => (el.id === inter.elementId ? normalized : el));
      });
      if (!discarded) {
        if (!toolLocked) {
          setActiveTool('selection');
          setSelectedIds(new Set([inter.elementId]));
        }
      }
      return;
    }

    if (inter.type === 'freedraw') {
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== inter.elementId) return el;
          const normalized = normalizePointsElement(el);
          collab.broadcastElements([normalized]);
          return normalized;
        }),
      );
      return;
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const scenePt = screenToScene(e.clientX, e.clientY, viewportRef.current);
    const hit = findElementAtPosition(
      elementsRef.current,
      scenePt.x,
      scenePt.y,
      viewportRef.current.zoom,
    );
    if (hit && hit.type === 'text') {
      startEditingTextElement(hit, false);
      return;
    }
    if (!hit && activeTool === 'selection') {
      const newTextEl = createElement('text', scenePt.x, scenePt.y, toolDefaults, {
        width: 140,
        height: (toolDefaults.fontSize || 20) * 1.4,
        text: '',
      });
      setElements((prev) => [...prev, newTextEl]);
      startEditingTextElement(newTextEl, true);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0025);
      setViewport((v) => zoomAtPoint(v, v.zoom * factor, e.clientX, e.clientY));
    } else {
      const dx = e.shiftKey ? e.deltaY : e.deltaX;
      const dy = e.shiftKey ? 0 : e.deltaY;
      setViewport((v) => ({
        ...v,
        scrollX: v.scrollX - dx / v.zoom,
        scrollY: v.scrollY - dy / v.zoom,
      }));
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isInput) {
        if (e.key === 'Escape' && editingText) {
          e.preventDefault();
          commitTextEditing(false);
        }
        return;
      }

      if (e.code === 'Space') {
        setSpacePressed(true);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(
          new Set(elementsRef.current.filter((x) => !x.isDeleted).map((x) => x.id)),
        );
        setActiveTool('selection');
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) {
          commitSceneUpdate((prev) => ungroupElements(prev, selectedIdsRef.current));
        } else {
          commitSceneUpdate((prev) => groupElements(prev, selectedIdsRef.current));
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setViewport((v) =>
          zoomAtPoint(v, v.zoom * 1.15, window.innerWidth / 2, window.innerHeight / 2),
        );
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setViewport((v) =>
          zoomAtPoint(v, v.zoom / 1.15, window.innerWidth / 2, window.innerHeight / 2),
        );
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        setViewport((v) =>
          zoomAtPoint(v, 1, window.innerWidth / 2, window.innerHeight / 2),
        );
        return;
      }
      if (mod && e.key === "'") {
        e.preventDefault();
        setGridSize((g) => (g ? null : 20));
        return;
      }
      if (mod && e.key === ']') {
        e.preventDefault();
        commitSceneUpdate((prev) => bringForward(prev, selectedIdsRef.current));
        return;
      }
      if (mod && e.key === '[') {
        e.preventDefault();
        commitSceneUpdate((prev) => sendBackward(prev, selectedIdsRef.current));
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }

      if (e.key === 'Escape') {
        setSelectedIds(new Set());
        setCollabOpen(false);
        setExportOpen(false);
        setShortcutsOpen(false);
        return;
      }

      if (e.key === '?') {
        setShortcutsOpen((v) => !v);
        return;
      }

      // Single-key tool shortcuts
      if (!mod && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'q') setToolLocked((v) => !v);
        else if (k === 'h') setActiveTool('hand');
        else if (k === '1' || k === 'v') setActiveTool('selection');
        else if (k === '2' || k === 'r') setActiveTool('rectangle');
        else if (k === '3' || k === 'd') setActiveTool('diamond');
        else if (k === '4' || k === 'o') setActiveTool('ellipse');
        else if (k === '5' || k === 'a') setActiveTool('arrow');
        else if (k === '6' || k === 'l') setActiveTool('line');
        else if (k === '7' || k === 'p') setActiveTool('freedraw');
        else if (k === '8' || k === 't') setActiveTool('text');
        else if (k === '9') imageInputRef.current?.click();
        else if (k === '0' || k === 'e') setActiveTool('eraser');
        else if (k === 'k') setActiveTool('laser');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) handleImageFile(file);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('paste', onPaste);
    };
  }, [
    commitSceneUpdate,
    commitTextEditing,
    editingText,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleImageFile,
    handleRedo,
    handleUndo,
  ]);

  const selectedElements = useMemo(
    () => elements.filter((e) => !e.isDeleted && selectedIds.has(e.id)),
    [elements, selectedIds],
  );

  const activeElementsCount = useMemo(
    () => elements.filter((e) => !e.isDeleted).length,
    [elements],
  );

  const editingTarget = editingText
    ? elements.find((e) => e.id === editingText.id)
    : null;

  const handleSaveExcalidrawFile = () => {
    const json = exportToExcalidrawJSON(elements, viewBackgroundColor, gridSize);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `drawing-${Date.now()}.excalidraw`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenExcalidrawFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      try {
        const parsed = parseExcalidrawJSON(reader.result);
        pushHistorySnapshot(elementsRef.current);
        setElements(parsed.elements);
        if (parsed.viewBackgroundColor) {
          setViewBackgroundColor(parsed.viewBackgroundColor);
        }
        if (parsed.gridSize !== undefined) {
          setGridSize(parsed.gridSize);
        }
        setSelectedIds(new Set());
        collab.broadcastSceneReplace(
          parsed.elements,
          parsed.viewBackgroundColor ?? viewBgRef.current,
        );
      } catch {
        // Ignore invalid file
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetCanvas = () => {
    pushHistorySnapshot(elementsRef.current);
    const tombstones = elementsRef.current.map((e) =>
      bumpElementVersion(e, { isDeleted: true }),
    );
    setElements([]);
    setSelectedIds(new Set());
    collab.broadcastSceneReplace(tombstones, viewBgRef.current);
  };

  const handleInsertLibraryItem = (item: LibraryItem) => {
    const center = screenToScene(
      window.innerWidth / 2,
      window.innerHeight / 2,
      viewportRef.current,
    );
    const created = item.build(center.x, center.y, toolDefaults);
    commitSceneUpdate(
      (prev) => [...prev, ...created],
      created.map((c) => c.id),
    );
    setSelectedIds(new Set(created.map((c) => c.id)));
    setActiveTool('selection');
  };

  return (
    <main
      className="relative w-screen h-screen overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
          const pt = screenToScene(e.clientX, e.clientY, viewportRef.current);
          handleImageFile(file, pt);
        }
      }}
    >
      {/* Infinite Drawing Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="excalidraw-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onPointerLeave={() => collab.broadcastCursor(null, Array.from(selectedIdsRef.current))}
        style={{ cursor: hoverCursor, touchAction: 'none' }}
        className="block w-full h-full"
      />

      {/* Inline Text Editor Overlay */}
      {editingText && editingTarget && (
        <textarea
          ref={textareaRef}
          aria-label="Edit canvas text"
          value={editingText.value}
          onChange={(e) =>
            setEditingText((prev) =>
              prev ? { ...prev, value: e.target.value } : null,
            )
          }
          onBlur={() => {
            if (Date.now() - textOpenedAtRef.current < 160) {
              requestAnimationFrame(() => textareaRef.current?.focus());
              return;
            }
            commitTextEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
              e.preventDefault();
              commitTextEditing(false);
            }
          }}
          style={{
            position: 'fixed',
            left: `${(editingTarget.x + viewport.scrollX) * viewport.zoom}px`,
            top: `${(editingTarget.y + viewport.scrollY) * viewport.zoom}px`,
            minWidth: `${Math.max(120, editingTarget.width * viewport.zoom)}px`,
            minHeight: `${Math.max(36, editingTarget.height * viewport.zoom)}px`,
            font: getFontCSS(
              editingTarget.fontFamily ?? toolDefaults.fontFamily,
              (editingTarget.fontSize ?? toolDefaults.fontSize) * viewport.zoom,
            ),
            lineHeight: 1.25,
            color: adaptColorForTheme(editingTarget.strokeColor, theme),
            textAlign: editingTarget.textAlign ?? 'left',
          }}
          className="z-40 bg-transparent border border-dashed border-[var(--brand-primary)] rounded outline-none resize-none p-1 overflow-hidden"
          rows={Math.max(1, editingText.value.split('\n').length)}
        />
      )}

      {/* Subtle Empty-Canvas Welcome Overlay */}
      <WelcomeOverlay
        visible={activeElementsCount === 0 && !editingText}
        onOpenFile={() => fileInputRef.current?.click()}
        onOpenCollab={() => setCollabOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Top-Left Main Menu */}
      <MainMenu
        theme={theme}
        viewBackgroundColor={viewBackgroundColor}
        gridSize={gridSize}
        onOpenFile={() => fileInputRef.current?.click()}
        onSaveFile={handleSaveExcalidrawFile}
        onOpenExport={() => setExportOpen(true)}
        onOpenCollab={() => setCollabOpen(true)}
        onToggleGrid={() => setGridSize((g) => (g ? null : 20))}
        onResetCanvas={handleResetCanvas}
        onChangeBackground={(color) => {
          setViewBackgroundColor(color);
          if (collab.roomId) collab.broadcastSceneReplace(elementsRef.current, color);
        }}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Top-Center Drawing Toolbar */}
      <TopToolbar
        activeTool={activeTool}
        toolLocked={toolLocked}
        onSelectTool={(t) => {
          setActiveTool(t);
          if (t !== 'selection') setSelectedIds(new Set());
        }}
        onToggleLock={() => setToolLocked((v) => !v)}
        onTriggerImageUpload={() => imageInputRef.current?.click()}
      />

      {/* Top-Right Collaboration & Library Controls */}
      <div className="fixed top-3 right-3 z-30 flex items-center gap-2">
        {collab.roomId && collab.collaborators.length > 0 && (
          <div className="hidden md:flex items-center -space-x-1.5 mr-1">
            {collab.collaborators.slice(0, 3).map((peer) => (
              <div
                key={peer.id}
                title={peer.username}
                className="w-7 h-7 rounded-full border-2 border-[var(--island-bg)] flex items-center justify-center text-[11px] font-bold text-white shadow-sm"
                style={{ backgroundColor: peer.color }}
              >
                {peer.username.slice(0, 1).toUpperCase()}
              </div>
            ))}
            {collab.collaborators.length > 3 && (
              <div className="w-7 h-7 rounded-full border-2 border-[var(--island-bg)] bg-[var(--surface-muted)] text-[var(--text-primary)] flex items-center justify-center text-[10px] font-bold">
                +{collab.collaborators.length - 3}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setCollabOpen(true)}
          aria-label="Share and live collaboration"
          className={`h-10 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-sm ${
            collab.roomId
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white'
          }`}
        >
          {collab.roomId ? (
            <>
              <Radio className="w-3.5 h-3.5" />
              <span>Live ({collab.collaborators.length + 1})</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setLibraryOpen((v) => !v)}
          aria-label="Library"
          aria-pressed={libraryOpen}
          className={`excalidraw-island h-10 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            libraryOpen
              ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span className="hidden sm:inline">Library</span>
        </button>
      </div>

      {/* Left Contextual Properties Panel */}
      <PropertiesPanel
        activeTool={activeTool}
        selectedElements={selectedElements}
        defaults={toolDefaults}
        onUpdateProperties={handleUpdateProperties}
        onBringToFront={() =>
          commitSceneUpdate((prev) => bringToFront(prev, selectedIdsRef.current))
        }
        onBringForward={() =>
          commitSceneUpdate((prev) => bringForward(prev, selectedIdsRef.current))
        }
        onSendBackward={() =>
          commitSceneUpdate((prev) => sendBackward(prev, selectedIdsRef.current))
        }
        onSendToBack={() =>
          commitSceneUpdate((prev) => sendToBack(prev, selectedIdsRef.current))
        }
        onDuplicate={handleDuplicateSelected}
        onDelete={handleDeleteSelected}
        onGroup={() =>
          commitSceneUpdate((prev) => groupElements(prev, selectedIdsRef.current))
        }
        onUngroup={() =>
          commitSceneUpdate((prev) => ungroupElements(prev, selectedIdsRef.current))
        }
        onFlipH={() =>
          commitSceneUpdate((prev) =>
            flipElementsHorizontal(prev, selectedIdsRef.current),
          )
        }
        onFlipV={() =>
          commitSceneUpdate((prev) =>
            flipElementsVertical(prev, selectedIdsRef.current),
          )
        }
      />

      {/* Right Library Drawer */}
      <LibraryDrawer
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onInsertItem={handleInsertLibraryItem}
      />

      {/* Bottom Zoom / Undo / Redo / Theme / Help */}
      <BottomBar
        zoom={viewport.zoom}
        canUndo={historyMeta.canUndo}
        canRedo={historyMeta.canRedo}
        theme={theme}
        onZoomIn={() =>
          setViewport((v) =>
            zoomAtPoint(v, v.zoom * 1.15, window.innerWidth / 2, window.innerHeight / 2),
          )
        }
        onZoomOut={() =>
          setViewport((v) =>
            zoomAtPoint(v, v.zoom / 1.15, window.innerWidth / 2, window.innerHeight / 2),
          )
        }
        onZoomReset={() =>
          setViewport((v) =>
            zoomAtPoint(v, 1, window.innerWidth / 2, window.innerHeight / 2),
          )
        }
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleTheme={handleToggleTheme}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Modals */}
      <CollaborationModal
        isOpen={collabOpen}
        onClose={() => setCollabOpen(false)}
        roomId={collab.roomId}
        status={collab.status}
        collaborators={collab.collaborators}
        profile={collab.profile}
        onStartSession={collab.startSession}
        onLeaveSession={collab.leaveSession}
        onUpdateProfile={collab.updateProfile}
      />

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        elements={elements}
        viewBackgroundColor={viewBackgroundColor}
        theme={theme}
      />

      <ShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidraw,.json,application/json"
        className="hidden"
        onChange={handleOpenExcalidrawFile}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageFile(file);
          e.target.value = '';
        }}
      />
    </main>
  );
}
