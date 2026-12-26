import test from 'node:test';
import assert from 'node:assert/strict';
import {
  screenToScene,
  sceneToScreen,
  zoomAtPoint,
  hitTestElement,
  resizeElement,
  elementsInMarquee,
  normalizeRect,
  hitTestTransformHandles,
  getElementBounds,
} from './geometry';
import type { ExcalidrawElement, Viewport } from '../types/excalidraw';

const baseEl = (overrides: Partial<ExcalidrawElement> = {}): ExcalidrawElement => ({
  id: 'el1',
  type: 'rectangle',
  x: 100,
  y: 100,
  width: 200,
  height: 100,
  angle: 0,
  strokeColor: '#1e1e1e',
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 1,
  opacity: 100,
  roundness: 'sharp',
  seed: 1,
  version: 1,
  versionNonce: 1,
  updated: 1,
  isDeleted: false,
  groupIds: [],
  ...overrides,
});

test('screenToScene and sceneToScreen are exact inverses', () => {
  const viewport: Viewport = { scrollX: 120, scrollY: -45, zoom: 1.75 };
  const scene = screenToScene(500, 320, viewport);
  const back = sceneToScreen(scene.x, scene.y, viewport);
  assert.ok(Math.abs(back.x - 500) < 1e-6);
  assert.ok(Math.abs(back.y - 320) < 1e-6);
});

test('zoomAtPoint preserves scene coordinate under cursor', () => {
  const viewport: Viewport = { scrollX: 0, scrollY: 0, zoom: 1 };
  const screenX = 400;
  const screenY = 300;
  const before = screenToScene(screenX, screenY, viewport);
  const next = zoomAtPoint(viewport, 2.5, screenX, screenY);
  const after = screenToScene(screenX, screenY, next);
  assert.ok(Math.abs(before.x - after.x) < 1e-6);
  assert.ok(Math.abs(before.y - after.y) < 1e-6);
  assert.equal(next.zoom, 2.5);
});

test('hitTestElement detects transparent rectangle border vs hollow center', () => {
  const rect = baseEl();
  assert.equal(hitTestElement(rect, 100, 150, 1), true);
  assert.equal(hitTestElement(rect, 200, 150, 1), false);
  const filledRect = baseEl({ backgroundColor: '#a5d8ff' });
  assert.equal(hitTestElement(filledRect, 200, 150, 1), true);
});

test('hitTestElement accounts for element rotation', () => {
  const rotated = baseEl({
    x: 100,
    y: 100,
    width: 100,
    height: 20,
    angle: Math.PI / 2,
    backgroundColor: '#ffc9c9',
  });
  // Center is (150, 110). Rotated 90 deg, vertical bar spans x ~140..160, y ~60..160
  assert.equal(hitTestElement(rotated, 150, 70, 1), true);
  assert.equal(hitTestElement(rotated, 105, 110, 1), false);
});

test('hitTestElement handles diamond, ellipse, and arrow segments', () => {
  const diamond = baseEl({ type: 'diamond', backgroundColor: '#ffec99' });
  assert.equal(hitTestElement(diamond, 200, 150, 1), true);
  assert.equal(hitTestElement(diamond, 105, 105, 1), false);

  const arrow = baseEl({
    type: 'arrow',
    x: 50,
    y: 50,
    width: 100,
    height: 0,
    points: [
      [0, 0],
      [100, 0],
    ],
  });
  assert.equal(hitTestElement(arrow, 100, 52, 1), true);
  assert.equal(hitTestElement(arrow, 100, 90, 1), false);
});

test('resizeElement scales rectangle from SE and NW handles accurately', () => {
  const rect = baseEl({ x: 100, y: 100, width: 100, height: 80 });
  const sePatch = resizeElement(rect, 'se', 250, 220, false);
  assert.equal(sePatch.x, 100);
  assert.equal(sePatch.y, 100);
  assert.equal(sePatch.width, 150);
  assert.equal(sePatch.height, 120);

  const nwPatch = resizeElement(rect, 'nw', 50, 60, false);
  assert.equal(nwPatch.x, 50);
  assert.equal(nwPatch.y, 60);
  assert.equal(nwPatch.width, 150);
  assert.equal(nwPatch.height, 120);
});

test('hitTestTransformHandles identifies corner and rotation handles', () => {
  const rect = baseEl({ x: 100, y: 100, width: 100, height: 100 });
  const bounds = getElementBounds(rect);
  assert.equal(hitTestTransformHandles(bounds, 0, 96, 96, 1), 'nw');
  assert.equal(hitTestTransformHandles(bounds, 0, 150, 72, 1), 'rotation');
  assert.equal(hitTestTransformHandles(bounds, 0, 150, 150, 1), null);
});

test('elementsInMarquee finds overlapping elements and skips deleted ones', () => {
  const el1 = baseEl({ id: '1', x: 10, y: 10, width: 50, height: 50 });
  const el2 = baseEl({ id: '2', x: 300, y: 300, width: 50, height: 50 });
  const el3 = baseEl({ id: '3', x: 20, y: 20, width: 30, height: 30, isDeleted: true });
  const marquee = normalizeRect(0, 0, 100, 100);
  const hits = elementsInMarquee([el1, el2, el3], marquee);
  assert.deepEqual(
    hits.map((h) => h.id),
    ['1'],
  );
});
