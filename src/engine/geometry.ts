import type {
  Bounds,
  ExcalidrawElement,
  HandleType,
  Viewport,
} from '../types/excalidraw.ts';

export function screenToScene(
  screenX: number,
  screenY: number,
  viewport: Viewport,
): { x: number; y: number } {
  return {
    x: screenX / viewport.zoom - viewport.scrollX,
    y: screenY / viewport.zoom - viewport.scrollY,
  };
}

export function sceneToScreen(
  sceneX: number,
  sceneY: number,
  viewport: Viewport,
): { x: number; y: number } {
  return {
    x: (sceneX + viewport.scrollX) * viewport.zoom,
    y: (sceneY + viewport.scrollY) * viewport.zoom,
  };
}

export function clampZoom(zoom: number): number {
  return Math.min(30, Math.max(0.1, zoom));
}

export function zoomAtPoint(
  viewport: Viewport,
  nextZoomRaw: number,
  screenX: number,
  screenY: number,
): Viewport {
  const nextZoom = clampZoom(nextZoomRaw);
  const scenePt = screenToScene(screenX, screenY, viewport);
  return {
    zoom: nextZoom,
    scrollX: screenX / nextZoom - scenePt.x,
    scrollY: screenY / nextZoom - scenePt.y,
  };
}

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Bounds {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  return {
    x,
    y,
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

export function snapToGrid(value: number, gridSize: number | null): number {
  if (!gridSize || gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

export function rotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angle: number,
): { x: number; y: number } {
  if (angle === 0) return { x: px, y: py };
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function getElementCenter(el: ExcalidrawElement): { cx: number; cy: number } {
  return {
    cx: el.x + el.width / 2,
    cy: el.y + el.height / 2,
  };
}

export function getElementBounds(el: ExcalidrawElement): Bounds {
  if (
    (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') &&
    el.points &&
    el.points.length > 0
  ) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of el.points) {
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    return {
      x: el.x + minX,
      y: el.y + minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  }
  return {
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
  };
}

export function getRotatedAABB(el: ExcalidrawElement): Bounds {
  const b = getElementBounds(el);
  if (!el.angle) return b;
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const corners = [
    rotatePoint(b.x, b.y, cx, cy, el.angle),
    rotatePoint(b.x + b.width, b.y, cx, cy, el.angle),
    rotatePoint(b.x + b.width, b.y + b.height, cx, cy, el.angle),
    rotatePoint(b.x, b.y + b.height, cx, cy, el.angle),
  ];
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    x: minX,
    y: minY,
    width: Math.max(...xs) - minX,
    height: Math.max(...ys) - minY,
  };
}

export function getCommonBounds(elements: ExcalidrawElement[]): Bounds | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getRotatedAABB(el);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestElement(
  el: ExcalidrawElement,
  sceneX: number,
  sceneY: number,
  zoom: number,
): boolean {
  if (el.isDeleted) return false;
  const threshold = Math.max(6, 10 / zoom) + el.strokeWidth / 2;
  const bounds = getElementBounds(el);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const local = rotatePoint(sceneX, sceneY, cx, cy, -el.angle);

  if (el.type === 'text' || el.type === 'image') {
    return (
      local.x >= bounds.x - threshold &&
      local.x <= bounds.x + bounds.width + threshold &&
      local.y >= bounds.y - threshold &&
      local.y <= bounds.y + bounds.height + threshold
    );
  }

  if (el.type === 'rectangle') {
    const hasFill = el.backgroundColor !== 'transparent';
    if (hasFill) {
      return (
        local.x >= bounds.x - threshold &&
        local.x <= bounds.x + bounds.width + threshold &&
        local.y >= bounds.y - threshold &&
        local.y <= bounds.y + bounds.height + threshold
      );
    }
    const x1 = bounds.x;
    const y1 = bounds.y;
    const x2 = bounds.x + bounds.width;
    const y2 = bounds.y + bounds.height;
    return (
      distToSegment(local.x, local.y, x1, y1, x2, y1) <= threshold ||
      distToSegment(local.x, local.y, x2, y1, x2, y2) <= threshold ||
      distToSegment(local.x, local.y, x2, y2, x1, y2) <= threshold ||
      distToSegment(local.x, local.y, x1, y2, x1, y1) <= threshold
    );
  }

  if (el.type === 'diamond') {
    const rx = Math.max(1, bounds.width / 2);
    const ry = Math.max(1, bounds.height / 2);
    const dx = Math.abs(local.x - cx) / rx;
    const dy = Math.abs(local.y - cy) / ry;
    const norm = dx + dy;
    if (el.backgroundColor !== 'transparent') {
      return norm <= 1 + threshold / Math.min(rx, ry);
    }
    const top = { x: cx, y: bounds.y };
    const right = { x: bounds.x + bounds.width, y: cy };
    const bottom = { x: cx, y: bounds.y + bounds.height };
    const left = { x: bounds.x, y: cy };
    return (
      distToSegment(local.x, local.y, top.x, top.y, right.x, right.y) <= threshold ||
      distToSegment(local.x, local.y, right.x, right.y, bottom.x, bottom.y) <= threshold ||
      distToSegment(local.x, local.y, bottom.x, bottom.y, left.x, left.y) <= threshold ||
      distToSegment(local.x, local.y, left.x, left.y, top.x, top.y) <= threshold
    );
  }

  if (el.type === 'ellipse') {
    const rx = Math.max(1, bounds.width / 2);
    const ry = Math.max(1, bounds.height / 2);
    const nx = (local.x - cx) / rx;
    const ny = (local.y - cy) / ry;
    const dist = Math.hypot(nx, ny);
    const tol = threshold / Math.max(1, Math.min(rx, ry));
    if (el.backgroundColor !== 'transparent') {
      return dist <= 1 + tol;
    }
    return Math.abs(dist - 1) <= tol;
  }

  if (
    (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') &&
    el.points &&
    el.points.length > 0
  ) {
    if (el.points.length === 1) {
      const [px, py] = el.points[0];
      return Math.hypot(local.x - (el.x + px), local.y - (el.y + py)) <= threshold;
    }
    for (let i = 0; i < el.points.length - 1; i++) {
      const [x1, y1] = el.points[i];
      const [x2, y2] = el.points[i + 1];
      if (
        distToSegment(
          local.x,
          local.y,
          el.x + x1,
          el.y + y1,
          el.x + x2,
          el.y + y2,
        ) <= threshold
      ) {
        return true;
      }
    }
    return false;
  }

  return false;
}

export function findElementAtPosition(
  elements: ExcalidrawElement[],
  sceneX: number,
  sceneY: number,
  zoom: number,
): ExcalidrawElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTestElement(elements[i], sceneX, sceneY, zoom)) {
      return elements[i];
    }
  }
  return null;
}

export function getHandlePositions(
  bounds: Bounds,
  zoom: number,
): Record<HandleType, { x: number; y: number }> {
  const pad = 4 / zoom;
  const x1 = bounds.x - pad;
  const y1 = bounds.y - pad;
  const x2 = bounds.x + bounds.width + pad;
  const y2 = bounds.y + bounds.height + pad;
  const xm = (x1 + x2) / 2;
  const ym = (y1 + y2) / 2;

  return {
    nw: { x: x1, y: y1 },
    n: { x: xm, y: y1 },
    ne: { x: x2, y: y1 },
    e: { x: x2, y: ym },
    se: { x: x2, y: y2 },
    s: { x: xm, y: y2 },
    sw: { x: x1, y: y2 },
    w: { x: x1, y: ym },
    rotation: { x: xm, y: y1 - 24 / zoom },
  };
}

export function hitTestTransformHandles(
  bounds: Bounds,
  angle: number,
  sceneX: number,
  sceneY: number,
  zoom: number,
): HandleType | null {
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const local = rotatePoint(sceneX, sceneY, cx, cy, -angle);
  const handles = getHandlePositions(bounds, zoom);
  const radius = 8 / zoom;

  const order: HandleType[] = ['rotation', 'nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'];
  for (const h of order) {
    const pt = handles[h];
    if (Math.hypot(local.x - pt.x, local.y - pt.y) <= radius) {
      return h;
    }
  }
  return null;
}

export function resizeElement(
  orig: ExcalidrawElement,
  handle: Exclude<HandleType, 'rotation'>,
  sceneX: number,
  sceneY: number,
  keepAspectRatio: boolean,
): Partial<ExcalidrawElement> {
  const bounds = getElementBounds(orig);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const local = rotatePoint(sceneX, sceneY, cx, cy, -orig.angle);

  let left = bounds.x;
  let top = bounds.y;
  let right = bounds.x + bounds.width;
  let bottom = bounds.y + bounds.height;

  if (handle.includes('w')) left = local.x;
  if (handle.includes('e')) right = local.x;
  if (handle.includes('n')) top = local.y;
  if (handle.includes('s')) bottom = local.y;

  let nextX = Math.min(left, right);
  let nextY = Math.min(top, bottom);
  let nextW = Math.max(4, Math.abs(right - left));
  let nextH = Math.max(4, Math.abs(bottom - top));

  if (keepAspectRatio && bounds.width > 0 && bounds.height > 0) {
    const ratio = bounds.width / bounds.height;
    if (handle === 'n' || handle === 's') {
      nextW = nextH * ratio;
    } else if (handle === 'e' || handle === 'w') {
      nextH = nextW / ratio;
    } else {
      if (nextW / nextH > ratio) {
        nextW = nextH * ratio;
      } else {
        nextH = nextW / ratio;
      }
      if (handle.includes('w')) nextX = right - nextW;
      if (handle.includes('n')) nextY = bottom - nextH;
    }
  }

  // Re-anchor rotated center so opposite corner doesn't drift when angle != 0
  if (orig.angle !== 0) {
    const newLocalCx = nextX + nextW / 2;
    const newLocalCy = nextY + nextH / 2;
    const worldCenter = rotatePoint(newLocalCx, newLocalCy, cx, cy, orig.angle);
    nextX = worldCenter.x - nextW / 2;
    nextY = worldCenter.y - nextH / 2;
  }

  if (
    (orig.type === 'line' || orig.type === 'arrow' || orig.type === 'freedraw') &&
    orig.points &&
    orig.points.length > 0
  ) {
    const origW = Math.max(1, bounds.width);
    const origH = Math.max(1, bounds.height);
    const scaleX = (right < left ? -1 : 1) * (nextW / origW);
    const scaleY = (bottom < top ? -1 : 1) * (nextH / origH);
    const flipX = right < left;
    const flipY = bottom < top;

    const scaledPoints: [number, number][] = orig.points.map(([px, py]) => {
      const relX = px - (bounds.x - orig.x);
      const relY = py - (bounds.y - orig.y);
      const sx = flipX ? nextW - relX * Math.abs(scaleX) : relX * Math.abs(scaleX);
      const sy = flipY ? nextH - relY * Math.abs(scaleY) : relY * Math.abs(scaleY);
      return [sx, sy];
    });

    return {
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      points: scaledPoints,
    };
  }

  if (orig.type === 'text') {
    const scale = Math.max(0.4, nextH / Math.max(1, bounds.height));
    return {
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      fontSize: Math.max(10, Math.round((orig.fontSize ?? 20) * scale)),
    };
  }

  return {
    x: nextX,
    y: nextY,
    width: nextW,
    height: nextH,
  };
}

export function normalizePointsElement(el: ExcalidrawElement): ExcalidrawElement {
  if (!el.points || el.points.length === 0) return el;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [px, py] of el.points) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  const shifted: [number, number][] = el.points.map(([px, py]) => [
    px - minX,
    py - minY,
  ]);
  return {
    ...el,
    x: el.x + minX,
    y: el.y + minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    points: shifted,
  };
}

export function elementsInMarquee(
  elements: ExcalidrawElement[],
  marquee: Bounds,
): ExcalidrawElement[] {
  return elements.filter((el) => {
    if (el.isDeleted) return false;
    const b = getRotatedAABB(el);
    return (
      b.x <= marquee.x + marquee.width &&
      b.x + b.width >= marquee.x &&
      b.y <= marquee.y + marquee.height &&
      b.y + b.height >= marquee.y
    );
  });
}
