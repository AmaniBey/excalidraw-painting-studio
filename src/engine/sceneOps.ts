import type {
  ElementType,
  ExcalidrawElement,
  FontFamily,
  Roundness,
  ToolDefaults,
} from '../types/excalidraw.ts';
import { getElementBounds } from './geometry.ts';

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647) + 1;
}

export function randomNonce(): number {
  return Math.floor(Math.random() * 1000000000);
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `el_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createElement(
  type: ElementType,
  x: number,
  y: number,
  defaults: ToolDefaults,
  overrides: Partial<ExcalidrawElement> = {},
): ExcalidrawElement {
  return {
    id: generateId(),
    type,
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    strokeColor: defaults.strokeColor,
    backgroundColor: defaults.backgroundColor,
    fillStyle: defaults.fillStyle,
    strokeWidth: defaults.strokeWidth,
    strokeStyle: defaults.strokeStyle,
    roughness: defaults.roughness,
    opacity: defaults.opacity,
    roundness: defaults.roundness,
    seed: randomSeed(),
    version: 1,
    versionNonce: randomNonce(),
    updated: Date.now(),
    isDeleted: false,
    groupIds: [],
    ...(type === 'arrow'
      ? {
          points: [
            [0, 0],
            [0, 0],
          ],
          startArrowhead: defaults.startArrowhead,
          endArrowhead: defaults.endArrowhead,
        }
      : {}),
    ...(type === 'line'
      ? {
          points: [
            [0, 0],
            [0, 0],
          ],
        }
      : {}),
    ...(type === 'freedraw'
      ? {
          points: [[0, 0]],
        }
      : {}),
    ...(type === 'text'
      ? {
          text: '',
          fontSize: defaults.fontSize,
          fontFamily: defaults.fontFamily,
          textAlign: defaults.textAlign,
        }
      : {}),
    ...overrides,
  };
}

export function bumpElementVersion(
  el: ExcalidrawElement,
  patch: Partial<ExcalidrawElement> = {},
): ExcalidrawElement {
  return {
    ...el,
    ...patch,
    version: el.version + 1,
    versionNonce: randomNonce(),
    updated: Date.now(),
  };
}

/**
 * Idempotent Last-Write-Wins element merge used by both client & server.
 * Preserves local ordering for existing elements and appends newly discovered
 * remote elements cleanly without duplicates.
 */
export function mergeRemoteElements(
  local: ExcalidrawElement[],
  remote: ExcalidrawElement[],
): ExcalidrawElement[] {
  const map = new Map<string, ExcalidrawElement>();
  const order: string[] = [];

  for (const el of local) {
    map.set(el.id, el);
    order.push(el.id);
  }

  for (const rEl of remote) {
    const existing = map.get(rEl.id);
    if (!existing) {
      map.set(rEl.id, rEl);
      order.push(rEl.id);
    } else if (
      rEl.version > existing.version ||
      (rEl.version === existing.version && rEl.versionNonce > existing.versionNonce)
    ) {
      map.set(rEl.id, rEl);
    }
  }

  return order.map((id) => map.get(id)!);
}

export function bringToFront(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  const unselected = elements.filter((e) => !selectedIds.has(e.id));
  const selected = elements
    .filter((e) => selectedIds.has(e.id))
    .map((e) => bumpElementVersion(e));
  return [...unselected, ...selected];
}

export function sendToBack(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  const selected = elements
    .filter((e) => selectedIds.has(e.id))
    .map((e) => bumpElementVersion(e));
  const unselected = elements.filter((e) => !selectedIds.has(e.id));
  return [...selected, ...unselected];
}

export function bringForward(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  const next = [...elements];
  for (let i = next.length - 2; i >= 0; i--) {
    if (selectedIds.has(next[i].id) && !selectedIds.has(next[i + 1].id)) {
      const moved = bumpElementVersion(next[i]);
      next[i] = next[i + 1];
      next[i + 1] = moved;
    }
  }
  return next;
}

export function sendBackward(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  const next = [...elements];
  for (let i = 1; i < next.length; i++) {
    if (selectedIds.has(next[i].id) && !selectedIds.has(next[i - 1].id)) {
      const moved = bumpElementVersion(next[i]);
      next[i] = next[i - 1];
      next[i - 1] = moved;
    }
  }
  return next;
}

export function duplicateElements(
  elements: ExcalidrawElement[],
  offset = 20,
): ExcalidrawElement[] {
  const groupMap = new Map<string, string>();
  return elements.map((el) => {
    const newGroups = el.groupIds.map((gid) => {
      if (!groupMap.has(gid)) groupMap.set(gid, generateId());
      return groupMap.get(gid)!;
    });
    return {
      ...el,
      id: generateId(),
      x: el.x + offset,
      y: el.y + offset,
      seed: randomSeed(),
      version: 1,
      versionNonce: randomNonce(),
      updated: Date.now(),
      groupIds: newGroups,
      points: el.points ? el.points.map(([px, py]) => [px, py] as [number, number]) : undefined,
    };
  });
}

export function flipElementsHorizontal(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  const selected = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted);
  if (selected.length === 0) return elements;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const el of selected) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    maxX = Math.max(maxX, b.x + b.width);
  }
  const midX = (minX + maxX) / 2;

  return elements.map((el) => {
    if (!selectedIds.has(el.id)) return el;
    const b = getElementBounds(el);
    const elCenterX = b.x + b.width / 2;
    const newCenterX = 2 * midX - elCenterX;
    const dx = newCenterX - elCenterX;
    if (el.points && el.points.length > 0) {
      const flippedPoints: [number, number][] = el.points.map(([px, py]) => [
        b.width - (px - (b.x - el.x)) + (b.x - el.x),
        py,
      ]);
      return bumpElementVersion(el, {
        x: el.x + dx,
        angle: -el.angle,
        points: flippedPoints,
        startArrowhead: el.endArrowhead,
        endArrowhead: el.startArrowhead,
      });
    }
    return bumpElementVersion(el, {
      x: el.x + dx,
      angle: -el.angle,
    });
  });
}

export function flipElementsVertical(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  const selected = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted);
  if (selected.length === 0) return elements;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const el of selected) {
    const b = getElementBounds(el);
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const midY = (minY + maxY) / 2;

  return elements.map((el) => {
    if (!selectedIds.has(el.id)) return el;
    const b = getElementBounds(el);
    const elCenterY = b.y + b.height / 2;
    const newCenterY = 2 * midY - elCenterY;
    const dy = newCenterY - elCenterY;
    if (el.points && el.points.length > 0) {
      const flippedPoints: [number, number][] = el.points.map(([px, py]) => [
        px,
        b.height - (py - (b.y - el.y)) + (b.y - el.y),
      ]);
      return bumpElementVersion(el, {
        y: el.y + dy,
        angle: -el.angle,
        points: flippedPoints,
      });
    }
    return bumpElementVersion(el, {
      y: el.y + dy,
      angle: -el.angle,
    });
  });
}

export function groupElements(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  if (selectedIds.size < 2) return elements;
  const newGroupId = generateId();
  return elements.map((el) =>
    selectedIds.has(el.id)
      ? bumpElementVersion(el, { groupIds: [...el.groupIds, newGroupId] })
      : el,
  );
}

export function ungroupElements(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
): ExcalidrawElement[] {
  const outerGroups = new Set<string>();
  for (const el of elements) {
    if (selectedIds.has(el.id) && el.groupIds.length > 0) {
      outerGroups.add(el.groupIds[el.groupIds.length - 1]);
    }
  }
  if (outerGroups.size === 0) return elements;
  return elements.map((el) => {
    if (!selectedIds.has(el.id) || el.groupIds.length === 0) return el;
    const topGroup = el.groupIds[el.groupIds.length - 1];
    if (outerGroups.has(topGroup)) {
      return bumpElementVersion(el, {
        groupIds: el.groupIds.slice(0, -1),
      });
    }
    return el;
  });
}

export function expandSelectionWithGroups(
  elements: ExcalidrawElement[],
  initialIds: Set<string>,
): Set<string> {
  const groupIds = new Set<string>();
  for (const el of elements) {
    if (initialIds.has(el.id) && !el.isDeleted) {
      for (const gid of el.groupIds) groupIds.add(gid);
    }
  }
  if (groupIds.size === 0) return initialIds;
  const expanded = new Set(initialIds);
  for (const el of elements) {
    if (!el.isDeleted && el.groupIds.some((gid) => groupIds.has(gid))) {
      expanded.add(el.id);
    }
  }
  return expanded;
}

export function exportToExcalidrawJSON(
  elements: ExcalidrawElement[],
  viewBackgroundColor: string,
  gridSize: number | null,
): string {
  const active = elements.filter((e) => !e.isDeleted);
  const payload = {
    type: 'excalidraw',
    version: 2,
    source: 'excalidraw-painting-studio',
    elements: active,
    appState: {
      viewBackgroundColor,
      gridSize,
    },
  };
  return JSON.stringify(payload, null, 2);
}

function mapLegacyFontFamily(raw: unknown): FontFamily {
  if (raw === 'hand' || raw === 'sans' || raw === 'mono') return raw;
  if (raw === 1 || raw === 5) return 'hand';
  if (raw === 2) return 'sans';
  if (raw === 3) return 'mono';
  return 'hand';
}

function mapLegacyRoundness(raw: unknown): Roundness {
  if (raw === 'sharp' || raw === 'round') return raw;
  if (raw && typeof raw === 'object') return 'round';
  return 'sharp';
}

export function parseExcalidrawJSON(rawText: string): {
  elements: ExcalidrawElement[];
  viewBackgroundColor?: string;
  gridSize?: number | null;
} {
  const parsed = JSON.parse(rawText);
  if (!parsed || !Array.isArray(parsed.elements)) {
    throw new Error('Invalid Excalidraw file: missing elements array');
  }
  const validTypes = new Set([
    'rectangle',
    'diamond',
    'ellipse',
    'arrow',
    'line',
    'freedraw',
    'text',
    'image',
  ]);

  const elements: ExcalidrawElement[] = parsed.elements
    .filter((el: any) => el && validTypes.has(el.type) && !el.isDeleted)
    .map((el: any) => ({
      id: typeof el.id === 'string' ? el.id : generateId(),
      type: el.type,
      x: Number(el.x) || 0,
      y: Number(el.y) || 0,
      width: Number(el.width) || 0,
      height: Number(el.height) || 0,
      angle: Number(el.angle) || 0,
      strokeColor: typeof el.strokeColor === 'string' ? el.strokeColor : '#1e1e1e',
      backgroundColor:
        typeof el.backgroundColor === 'string' ? el.backgroundColor : 'transparent',
      fillStyle:
        el.fillStyle === 'solid' || el.fillStyle === 'cross-hatch'
          ? el.fillStyle
          : 'hachure',
      strokeWidth: Number(el.strokeWidth) || 2,
      strokeStyle:
        el.strokeStyle === 'dashed' || el.strokeStyle === 'dotted'
          ? el.strokeStyle
          : 'solid',
      roughness: typeof el.roughness === 'number' ? el.roughness : 1,
      opacity: typeof el.opacity === 'number' ? el.opacity : 100,
      roundness: mapLegacyRoundness(el.roundness),
      seed: typeof el.seed === 'number' ? el.seed : randomSeed(),
      version: typeof el.version === 'number' ? el.version : 1,
      versionNonce: typeof el.versionNonce === 'number' ? el.versionNonce : randomNonce(),
      updated: typeof el.updated === 'number' ? el.updated : Date.now(),
      isDeleted: false,
      groupIds: Array.isArray(el.groupIds) ? el.groupIds : [],
      points: Array.isArray(el.points) ? el.points : undefined,
      startArrowhead: el.startArrowhead ?? 'none',
      endArrowhead: el.endArrowhead ?? (el.type === 'arrow' ? 'arrow' : 'none'),
      text: typeof el.text === 'string' ? el.text : undefined,
      fontSize: typeof el.fontSize === 'number' ? el.fontSize : undefined,
      fontFamily: el.fontFamily ? mapLegacyFontFamily(el.fontFamily) : undefined,
      textAlign: el.textAlign ?? undefined,
      dataURL: typeof el.dataURL === 'string' ? el.dataURL : undefined,
    }));

  return {
    elements,
    viewBackgroundColor:
      typeof parsed.appState?.viewBackgroundColor === 'string'
        ? parsed.appState.viewBackgroundColor
        : undefined,
    gridSize:
      typeof parsed.appState?.gridSize === 'number' || parsed.appState?.gridSize === null
        ? parsed.appState.gridSize
        : undefined,
  };
}
