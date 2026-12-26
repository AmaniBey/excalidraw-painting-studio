import rough from 'roughjs';
import { getStroke } from 'perfect-freehand';
import type {
  Arrowhead,
  Bounds,
  Collaborator,
  ExcalidrawElement,
  FontFamily,
  LaserPoint,
  Viewport,
} from '../types/excalidraw';
import {
  getCommonBounds,
  getElementBounds,
  getHandlePositions,
  rotatePoint,
} from './geometry';

const imageCache = new Map<string, HTMLImageElement>();

export function getFontCSS(fontFamily: FontFamily = 'hand', fontSize = 20): string {
  switch (fontFamily) {
    case 'sans':
      return `${fontSize}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    case 'mono':
      return `${fontSize}px "JetBrains Mono", monospace`;
    case 'hand':
    default:
      return `${fontSize}px "Patrick Hand", "Caveat", cursive`;
  }
}

export function measureTextDimensions(
  text: string,
  fontFamily: FontFamily = 'hand',
  fontSize = 20,
): { width: number; height: number } {
  if (typeof document === 'undefined') {
    const lines = text.split('\n');
    const maxLen = Math.max(1, ...lines.map((l) => l.length));
    return {
      width: Math.max(20, maxLen * fontSize * 0.6),
      height: Math.max(fontSize * 1.25, lines.length * fontSize * 1.25),
    };
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: 100, height: fontSize * 1.3 };
  ctx.font = getFontCSS(fontFamily, fontSize);
  const lines = text.split('\n');
  const lineHeight = fontSize * 1.25;
  let maxW = 16;
  for (const line of lines) {
    const w = ctx.measureText(line || ' ').width;
    if (w > maxW) maxW = w;
  }
  return {
    width: Math.ceil(maxW + 8),
    height: Math.ceil(Math.max(1, lines.length) * lineHeight + 4),
  };
}

export function adaptColorForTheme(color: string, theme: 'light' | 'dark'): string {
  if (color === 'transparent') return color;
  if (theme === 'dark') {
    if (color.toLowerCase() === '#1e1e1e' || color.toLowerCase() === '#000000') {
      return '#e3e3e8';
    }
    if (color.toLowerCase() === '#ffffff') {
      return '#1e1e1e';
    }
  }
  return color;
}

function getStrokeDash(style: ExcalidrawElement['strokeStyle'], strokeWidth: number): number[] | undefined {
  if (style === 'dashed') return [Math.max(6, strokeWidth * 4), Math.max(4, strokeWidth * 2.5)];
  if (style === 'dotted') return [Math.max(1.5, strokeWidth * 0.8), Math.max(4, strokeWidth * 2.2)];
  return undefined;
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rad = Math.min(r, w / 2, h / 2);
  return [
    `M ${x + rad} ${y}`,
    `L ${x + w - rad} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + rad}`,
    `L ${x + w} ${y + h - rad}`,
    `Q ${x + w} ${y + h} ${x + w - rad} ${y + h}`,
    `L ${x + rad} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - rad}`,
    `L ${x} ${y + rad}`,
    `Q ${x} ${y} ${x + rad} ${y}`,
    'Z',
  ].join(' ');
}

function roundedDiamondPath(x: number, y: number, w: number, h: number, round: boolean): string {
  const cx = x + w / 2;
  const cy = y + h / 2;
  if (!round) {
    return `M ${cx} ${y} L ${x + w} ${cy} L ${cx} ${y + h} L ${x} ${cy} Z`;
  }
  const t = 0.14;
  const pTop1 = [cx - w * 0.5 * t, y + h * 0.5 * t];
  const pTop2 = [cx + w * 0.5 * t, y + h * 0.5 * t];
  const pRight1 = [x + w - w * 0.5 * t, cy - h * 0.5 * t];
  const pRight2 = [x + w - w * 0.5 * t, cy + h * 0.5 * t];
  const pBot1 = [cx + w * 0.5 * t, y + h - h * 0.5 * t];
  const pBot2 = [cx - w * 0.5 * t, y + h - h * 0.5 * t];
  const pLeft1 = [x + w * 0.5 * t, cy + h * 0.5 * t];
  const pLeft2 = [x + w * 0.5 * t, cy - h * 0.5 * t];

  return [
    `M ${pTop2[0]} ${pTop2[1]}`,
    `L ${pRight1[0]} ${pRight1[1]}`,
    `Q ${x + w} ${cy} ${pRight2[0]} ${pRight2[1]}`,
    `L ${pBot1[0]} ${pBot1[1]}`,
    `Q ${cx} ${y + h} ${pBot2[0]} ${pBot2[1]}`,
    `L ${pLeft1[0]} ${pLeft1[1]}`,
    `Q ${x} ${cy} ${pLeft2[0]} ${pLeft2[1]}`,
    `L ${pTop1[0]} ${pTop1[1]}`,
    `Q ${cx} ${y} ${pTop2[0]} ${pTop2[1]}`,
    'Z',
  ].join(' ');
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  rc: ReturnType<typeof rough.canvas>,
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  headType: Arrowhead,
  strokeColor: string,
  strokeWidth: number,
  roughness: number,
  seed: number,
) {
  if (!headType || headType === 'none') return;
  const angle = Math.atan2(tipY - fromY, tipX - fromX);
  const len = Math.max(12, strokeWidth * 5);

  if (headType === 'arrow') {
    const spread = Math.PI / 6;
    const x1 = tipX - len * Math.cos(angle - spread);
    const y1 = tipY - len * Math.sin(angle - spread);
    const x2 = tipX - len * Math.cos(angle + spread);
    const y2 = tipY - len * Math.sin(angle + spread);
    rc.linearPath(
      [
        [x1, y1],
        [tipX, tipY],
        [x2, y2],
      ],
      {
        stroke: strokeColor,
        strokeWidth,
        roughness: roughness * 0.7,
        seed,
      },
    );
  } else if (headType === 'triangle') {
    const spread = Math.PI / 6.5;
    const x1 = tipX - len * Math.cos(angle - spread);
    const y1 = tipY - len * Math.sin(angle - spread);
    const x2 = tipX - len * Math.cos(angle + spread);
    const y2 = tipY - len * Math.sin(angle + spread);
    rc.polygon(
      [
        [tipX, tipY],
        [x1, y1],
        [x2, y2],
      ],
      {
        stroke: strokeColor,
        fill: strokeColor,
        fillStyle: 'solid',
        strokeWidth,
        roughness: roughness * 0.6,
        seed,
      },
    );
  } else if (headType === 'bar') {
    const half = len * 0.55;
    const perp = angle + Math.PI / 2;
    const x1 = tipX + half * Math.cos(perp);
    const y1 = tipY + half * Math.sin(perp);
    const x2 = tipX - half * Math.cos(perp);
    const y2 = tipY - half * Math.sin(perp);
    rc.line(x1, y1, x2, y2, {
      stroke: strokeColor,
      strokeWidth,
      roughness: roughness * 0.6,
      seed,
    });
  } else if (headType === 'dot') {
    const r = Math.max(4, strokeWidth * 2.5);
    ctx.save();
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.arc(tipX, tipY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function renderSingleElement(
  ctx: CanvasRenderingContext2D,
  rc: ReturnType<typeof rough.canvas>,
  el: ExcalidrawElement,
  theme: 'light' | 'dark',
  onImageLoad?: () => void,
) {
  if (el.isDeleted) return;
  const strokeColor = adaptColorForTheme(el.strokeColor, theme);
  const bgColor = adaptColorForTheme(el.backgroundColor, theme);
  const bounds = getElementBounds(el);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity / 100));

  if (el.angle !== 0) {
    ctx.translate(cx, cy);
    ctx.rotate(el.angle);
    ctx.translate(-cx, -cy);
  }

  const dash = getStrokeDash(el.strokeStyle, el.strokeWidth);
  const roughOpts = {
    stroke: strokeColor,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    fill: bgColor !== 'transparent' ? bgColor : undefined,
    fillStyle: el.fillStyle,
    fillWeight: Math.max(0.8, el.strokeWidth * 0.6),
    hachureGap: Math.max(4, el.strokeWidth * 2.8),
    seed: el.seed,
    strokeLineDash: dash,
    disableMultiStroke: el.strokeStyle !== 'solid',
  };

  if (el.type === 'rectangle') {
    if (el.roundness === 'round') {
      const r = Math.min(24, Math.min(el.width, el.height) * 0.2);
      rc.path(roundedRectPath(el.x, el.y, el.width, el.height, r), roughOpts);
    } else {
      rc.rectangle(el.x, el.y, el.width, el.height, roughOpts);
    }
  } else if (el.type === 'diamond') {
    rc.path(
      roundedDiamondPath(el.x, el.y, el.width, el.height, el.roundness === 'round'),
      roughOpts,
    );
  } else if (el.type === 'ellipse') {
    rc.ellipse(
      el.x + el.width / 2,
      el.y + el.height / 2,
      Math.max(2, el.width),
      Math.max(2, el.height),
      roughOpts,
    );
  } else if ((el.type === 'line' || el.type === 'arrow') && el.points && el.points.length >= 2) {
    const absPts: [number, number][] = el.points.map(([px, py]) => [el.x + px, el.y + py]);
    if (el.roundness === 'round' && absPts.length >= 3) {
      rc.curve(absPts, {
        ...roughOpts,
        fill: undefined,
      });
    } else {
      rc.linearPath(absPts, {
        ...roughOpts,
        fill: undefined,
      });
    }
    if (el.type === 'arrow') {
      const first = absPts[0];
      const second = absPts[1];
      const last = absPts[absPts.length - 1];
      const prev = absPts[absPts.length - 2];
      drawArrowhead(
        ctx,
        rc,
        first[0],
        first[1],
        second[0],
        second[1],
        el.startArrowhead ?? 'none',
        strokeColor,
        el.strokeWidth,
        el.roughness,
        el.seed + 1,
      );
      drawArrowhead(
        ctx,
        rc,
        last[0],
        last[1],
        prev[0],
        prev[1],
        el.endArrowhead ?? 'arrow',
        strokeColor,
        el.strokeWidth,
        el.roughness,
        el.seed + 2,
      );
    }
  } else if (el.type === 'freedraw' && el.points && el.points.length > 0) {
    const absPts = el.points.map(([px, py]) => [el.x + px, el.y + py] as [number, number]);
    const outline = getStroke(absPts, {
      size: Math.max(2.5, el.strokeWidth * 2.6),
      thinning: 0.55,
      smoothing: 0.55,
      streamline: 0.5,
      simulatePressure: true,
    });
    if (outline.length > 0) {
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.moveTo(outline[0][0], outline[0][1]);
      for (let i = 1; i < outline.length; i++) {
        const [p0x, p0y] = outline[i - 1];
        const [p1x, p1y] = outline[i];
        ctx.quadraticCurveTo(p0x, p0y, (p0x + p1x) / 2, (p0y + p1y) / 2);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (el.type === 'text' && el.text) {
    const fontSize = el.fontSize ?? 20;
    const fontFamily = el.fontFamily ?? 'hand';
    const align = el.textAlign ?? 'left';
    ctx.font = getFontCSS(fontFamily, fontSize);
    ctx.fillStyle = strokeColor;
    ctx.textBaseline = 'top';
    ctx.textAlign = align;
    const lineHeight = fontSize * 1.25;
    const lines = el.text.split('\n');
    const anchorX =
      align === 'center'
        ? el.x + el.width / 2
        : align === 'right'
          ? el.x + el.width - 4
          : el.x + 4;
    lines.forEach((line, idx) => {
      ctx.fillText(line, anchorX, el.y + 2 + idx * lineHeight);
    });
  } else if (el.type === 'image' && el.dataURL) {
    let img = imageCache.get(el.dataURL);
    if (!img) {
      img = new Image();
      img.onload = () => onImageLoad?.();
      img.src = el.dataURL;
      imageCache.set(el.dataURL, img);
    }
    if (img.complete && img.naturalWidth > 0) {
      ctx.save();
      if (el.roundness === 'round') {
        const r = Math.min(16, Math.min(el.width, el.height) * 0.1);
        ctx.beginPath();
        ctx.roundRect(el.x, el.y, el.width, el.height, r);
        ctx.clip();
      }
      ctx.drawImage(img, el.x, el.y, el.width, el.height);
      ctx.restore();
    }
  }

  ctx.restore();
}

export interface RenderSceneOptions {
  canvas: HTMLCanvasElement;
  elements: ExcalidrawElement[];
  viewport: Viewport;
  theme: 'light' | 'dark';
  viewBackgroundColor: string;
  gridSize: number | null;
  selectedIds: Set<string>;
  editingTextId: string | null;
  marqueeRect: Bounds | null;
  laserPoints: LaserPoint[];
  collaborators: Collaborator[];
  onImageLoad?: () => void;
}

export function renderScene(opts: RenderSceneOptions) {
  const {
    canvas,
    elements,
    viewport,
    theme,
    viewBackgroundColor,
    gridSize,
    selectedIds,
    editingTextId,
    marqueeRect,
    laserPoints,
    collaborators,
    onImageLoad,
  } = opts;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const cssW = canvas.width / dpr;
  const cssH = canvas.height / dpr;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Canvas background
  ctx.fillStyle = viewBackgroundColor;
  ctx.fillRect(0, 0, cssW, cssH);

  // 2. Optional Grid
  if (gridSize && gridSize > 0) {
    const step = gridSize * viewport.zoom;
    if (step >= 6) {
      const offsetX = ((viewport.scrollX * viewport.zoom) % step + step) % step;
      const offsetY = ((viewport.scrollY * viewport.zoom) % step + step) % step;
      ctx.strokeStyle =
        theme === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = offsetX; x < cssW; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
      }
      for (let y = offsetY; y < cssH; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
      }
      ctx.stroke();
    }
  }

  // 3. Apply infinite canvas camera transform
  ctx.translate(viewport.scrollX * viewport.zoom, viewport.scrollY * viewport.zoom);
  ctx.scale(viewport.zoom, viewport.zoom);

  const rc = rough.canvas(canvas);

  // 4. Render elements
  for (const el of elements) {
    if (el.isDeleted) continue;
    if (el.id === editingTextId) continue;
    renderSingleElement(ctx, rc, el, theme, onImageLoad);
  }

  // 5. Render remote collaborators' element selection highlights
  for (const peer of collaborators) {
    if (!peer.selectedElementIds || peer.selectedElementIds.length === 0) continue;
    const peerElements = elements.filter(
      (e) => !e.isDeleted && peer.selectedElementIds!.includes(e.id),
    );
    for (const el of peerElements) {
      const b = getElementBounds(el);
      const pad = 4 / viewport.zoom;
      ctx.save();
      if (el.angle !== 0) {
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        ctx.translate(cx, cy);
        ctx.rotate(el.angle);
        ctx.translate(-cx, -cy);
      }
      ctx.strokeStyle = peer.color;
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.setLineDash([4 / viewport.zoom, 3 / viewport.zoom]);
      ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);
      ctx.restore();
    }
  }

  // 6. Render local selection bounding box & transform handles
  const selectedElements = elements.filter(
    (e) => !e.isDeleted && selectedIds.has(e.id) && e.id !== editingTextId,
  );
  if (selectedElements.length === 1) {
    const el = selectedElements[0];
    const b = getElementBounds(el);
    const pad = 4 / viewport.zoom;
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const handles = getHandlePositions(b, viewport.zoom);

    ctx.save();
    if (el.angle !== 0) {
      ctx.translate(cx, cy);
      ctx.rotate(el.angle);
      ctx.translate(-cx, -cy);
    }

    ctx.strokeStyle = '#6965db';
    ctx.lineWidth = 1.25 / viewport.zoom;
    ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);

    // Stem to rotation handle
    ctx.beginPath();
    ctx.moveTo(handles.n.x, handles.n.y);
    ctx.lineTo(handles.rotation.x, handles.rotation.y);
    ctx.stroke();

    const size = 8 / viewport.zoom;
    const cornerHandles: (keyof typeof handles)[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    for (const h of cornerHandles) {
      const pt = handles[h];
      ctx.fillStyle = theme === 'dark' ? '#1e1e24' : '#ffffff';
      ctx.strokeStyle = '#6965db';
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.beginPath();
      ctx.roundRect(pt.x - size / 2, pt.y - size / 2, size, size, 2 / viewport.zoom);
      ctx.fill();
      ctx.stroke();
    }

    // Rotation circle handle
    ctx.fillStyle = theme === 'dark' ? '#1e1e24' : '#ffffff';
    ctx.strokeStyle = '#6965db';
    ctx.beginPath();
    ctx.arc(handles.rotation.x, handles.rotation.y, 4.5 / viewport.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  } else if (selectedElements.length > 1) {
    // Individual faint boxes
    for (const el of selectedElements) {
      const b = getElementBounds(el);
      const pad = 2 / viewport.zoom;
      ctx.save();
      if (el.angle !== 0) {
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        ctx.translate(cx, cy);
        ctx.rotate(el.angle);
        ctx.translate(-cx, -cy);
      }
      ctx.strokeStyle = 'rgba(105, 101, 219, 0.55)';
      ctx.lineWidth = 1 / viewport.zoom;
      ctx.setLineDash([4 / viewport.zoom, 3 / viewport.zoom]);
      ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);
      ctx.restore();
    }
    const common = getCommonBounds(selectedElements);
    if (common) {
      const pad = 6 / viewport.zoom;
      ctx.save();
      ctx.strokeStyle = '#6965db';
      ctx.lineWidth = 1.25 / viewport.zoom;
      ctx.strokeRect(
        common.x - pad,
        common.y - pad,
        common.width + pad * 2,
        common.height + pad * 2,
      );
      ctx.restore();
    }
  }

  // 7. Marquee selection box
  if (marqueeRect && (marqueeRect.width > 1 || marqueeRect.height > 1)) {
    ctx.save();
    ctx.fillStyle = 'rgba(105, 101, 219, 0.1)';
    ctx.strokeStyle = '#6965db';
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.fillRect(marqueeRect.x, marqueeRect.y, marqueeRect.width, marqueeRect.height);
    ctx.strokeRect(marqueeRect.x, marqueeRect.y, marqueeRect.width, marqueeRect.height);
    ctx.restore();
  }

  // 8. Laser pointer trail
  if (laserPoints.length > 1) {
    const now = Date.now();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < laserPoints.length; i++) {
      const p0 = laserPoints[i - 1];
      const p1 = laserPoints[i];
      const age = now - p1.timestamp;
      const alpha = Math.max(0, 1 - age / 950);
      if (alpha <= 0) continue;
      ctx.strokeStyle = `rgba(224, 49, 49, ${alpha})`;
      ctx.lineWidth = (3 + alpha * 3) / viewport.zoom;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    const head = laserPoints[laserPoints.length - 1];
    const headAlpha = Math.max(0, 1 - (now - head.timestamp) / 950);
    if (headAlpha > 0) {
      ctx.fillStyle = `rgba(224, 49, 49, ${headAlpha})`;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 4.5 / viewport.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 9. Remote collaborator live cursors (drawn in screen-consistent scale)
  for (const peer of collaborators) {
    if (!peer.pointer) continue;
    const { x, y } = peer.pointer;
    const invZoom = 1 / viewport.zoom;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(invZoom, invZoom);

    // Cursor pointer arrow
    ctx.fillStyle = peer.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(4.5, 12.5);
    ctx.lineTo(10.5, 12.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Name pill next to cursor
    const label = peer.username || 'Guest';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = textW + 14;
    const pillH = 20;
    ctx.fillStyle = peer.color;
    ctx.beginPath();
    ctx.roundRect(10, 12, pillW, pillH, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(label, 17, 12 + pillH / 2 + 0.5);

    ctx.restore();
  }

  ctx.restore();
}

export async function exportSceneToPNG(
  elements: ExcalidrawElement[],
  options: {
    withBackground: boolean;
    backgroundColor: string;
    theme: 'light' | 'dark';
    scale?: number;
    padding?: number;
  },
): Promise<Blob | null> {
  const active = elements.filter((e) => !e.isDeleted);
  const bounds = getCommonBounds(active);
  if (!bounds) return null;

  const scale = options.scale ?? 2;
  const padding = options.padding ?? 24;
  const width = Math.max(1, Math.ceil(bounds.width + padding * 2));
  const height = Math.max(1, Math.ceil(bounds.height + padding * 2));

  const offscreen = document.createElement('canvas');
  offscreen.width = width * scale;
  offscreen.height = height * scale;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  ctx.scale(scale, scale);
  if (options.withBackground) {
    ctx.fillStyle = options.backgroundColor;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.translate(-bounds.x + padding, -bounds.y + padding);
  const rc = rough.canvas(offscreen);
  for (const el of active) {
    renderSingleElement(ctx, rc, el, options.theme);
  }

  return new Promise((resolve) => {
    offscreen.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function exportSceneToSVG(
  elements: ExcalidrawElement[],
  options: {
    withBackground: boolean;
    backgroundColor: string;
    theme: 'light' | 'dark';
    padding?: number;
  },
): string {
  const active = elements.filter((e) => !e.isDeleted);
  const bounds = getCommonBounds(active) ?? { x: 0, y: 0, width: 400, height: 300 };
  const padding = options.padding ?? 24;
  const width = Math.max(1, Math.ceil(bounds.width + padding * 2));
  const height = Math.max(1, Math.ceil(bounds.height + padding * 2));

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('xmlns', svgNS);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  if (options.withBackground) {
    const bgRect = document.createElementNS(svgNS, 'rect');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', String(width));
    bgRect.setAttribute('height', String(height));
    bgRect.setAttribute('fill', options.backgroundColor);
    svg.appendChild(bgRect);
  }

  const rs = rough.svg(svg);
  const gRoot = document.createElementNS(svgNS, 'g');
  gRoot.setAttribute('transform', `translate(${-bounds.x + padding}, ${-bounds.y + padding})`);

  for (const el of active) {
    const stroke = adaptColorForTheme(el.strokeColor, options.theme);
    const bg = adaptColorForTheme(el.backgroundColor, options.theme);
    const elBounds = getElementBounds(el);
    const cx = elBounds.x + elBounds.width / 2;
    const cy = elBounds.y + elBounds.height / 2;

    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('opacity', String(el.opacity / 100));
    if (el.angle !== 0) {
      const deg = (el.angle * 180) / Math.PI;
      g.setAttribute('transform', `rotate(${deg} ${cx} ${cy})`);
    }

    const dash = getStrokeDash(el.strokeStyle, el.strokeWidth);
    const roughOpts = {
      stroke,
      strokeWidth: el.strokeWidth,
      roughness: el.roughness,
      fill: bg !== 'transparent' ? bg : undefined,
      fillStyle: el.fillStyle,
      seed: el.seed,
      strokeLineDash: dash,
    };

    if (el.type === 'rectangle') {
      if (el.roundness === 'round') {
        const r = Math.min(24, Math.min(el.width, el.height) * 0.2);
        g.appendChild(rs.path(roundedRectPath(el.x, el.y, el.width, el.height, r), roughOpts));
      } else {
        g.appendChild(rs.rectangle(el.x, el.y, el.width, el.height, roughOpts));
      }
    } else if (el.type === 'diamond') {
      g.appendChild(
        rs.path(
          roundedDiamondPath(el.x, el.y, el.width, el.height, el.roundness === 'round'),
          roughOpts,
        ),
      );
    } else if (el.type === 'ellipse') {
      g.appendChild(
        rs.ellipse(
          el.x + el.width / 2,
          el.y + el.height / 2,
          Math.max(2, el.width),
          Math.max(2, el.height),
          roughOpts,
        ),
      );
    } else if ((el.type === 'line' || el.type === 'arrow') && el.points && el.points.length >= 2) {
      const pts: [number, number][] = el.points.map(([px, py]) => [el.x + px, el.y + py]);
      g.appendChild(rs.linearPath(pts, { ...roughOpts, fill: undefined }));
    } else if (el.type === 'freedraw' && el.points && el.points.length > 0) {
      const absPts = el.points.map(([px, py]) => [el.x + px, el.y + py] as [number, number]);
      const outline = getStroke(absPts, {
        size: Math.max(2.5, el.strokeWidth * 2.6),
        thinning: 0.55,
        smoothing: 0.55,
      });
      if (outline.length > 0) {
        const d =
          `M ${outline[0][0]} ${outline[0][1]} ` +
          outline
            .slice(1)
            .map(([px, py]) => `L ${px} ${py}`)
            .join(' ') +
          ' Z';
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', stroke);
        g.appendChild(path);
      }
    } else if (el.type === 'text' && el.text) {
      const fontSize = el.fontSize ?? 20;
      const lineHeight = fontSize * 1.25;
      const lines = el.text.split('\n');
      lines.forEach((line, idx) => {
        const textNode = document.createElementNS(svgNS, 'text');
        textNode.setAttribute('x', String(el.x + 4));
        textNode.setAttribute('y', String(el.y + fontSize + idx * lineHeight));
        textNode.setAttribute('fill', stroke);
        textNode.setAttribute('font-size', String(fontSize));
        textNode.setAttribute(
          'font-family',
          el.fontFamily === 'mono'
            ? 'JetBrains Mono, monospace'
            : el.fontFamily === 'sans'
              ? 'Plus Jakarta Sans, sans-serif'
              : 'Patrick Hand, cursive',
        );
        textNode.textContent = line;
        g.appendChild(textNode);
      });
    } else if (el.type === 'image' && el.dataURL) {
      const imgNode = document.createElementNS(svgNS, 'image');
      imgNode.setAttribute('x', String(el.x));
      imgNode.setAttribute('y', String(el.y));
      imgNode.setAttribute('width', String(el.width));
      imgNode.setAttribute('height', String(el.height));
      imgNode.setAttribute('href', el.dataURL);
      g.appendChild(imgNode);
    }

    gRoot.appendChild(g);
  }

  svg.appendChild(gRoot);
  return new XMLSerializer().serializeToString(svg);
}

export function getCursorForHandle(handle: string | null): string {
  switch (handle) {
    case 'nw':
    case 'se':
      return 'nwse-resize';
    case 'ne':
    case 'sw':
      return 'nesw-resize';
    case 'n':
    case 's':
      return 'ns-resize';
    case 'e':
    case 'w':
      return 'ew-resize';
    case 'rotation':
      return 'grab';
    default:
      return 'default';
  }
}

export function computeRotationAngle(
  bounds: Bounds,
  sceneX: number,
  sceneY: number,
  snapToStep: boolean,
): number {
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  let angle = Math.atan2(sceneY - cy, sceneX - cx) + Math.PI / 2;
  if (snapToStep) {
    const step = Math.PI / 12; // 15 deg
    angle = Math.round(angle / step) * step;
  }
  return angle;
}

export function clampRotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angle: number,
) {
  return rotatePoint(px, py, cx, cy, angle);
}
