import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createElement,
  bumpElementVersion,
  mergeRemoteElements,
  bringToFront,
  sendToBack,
  duplicateElements,
  groupElements,
  ungroupElements,
  expandSelectionWithGroups,
  exportToExcalidrawJSON,
  parseExcalidrawJSON,
} from './sceneOps';
import type { ToolDefaults } from '../types/excalidraw';

const defaults: ToolDefaults = {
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

test('mergeRemoteElements is idempotent and applies higher version LWW', () => {
  const a1 = createElement('rectangle', 10, 20, defaults, { id: 'a', width: 50, height: 50 });
  const b1 = createElement('ellipse', 100, 100, defaults, { id: 'b', width: 40, height: 40 });

  const a2 = bumpElementVersion(a1, { x: 80 });
  const c1 = createElement('diamond', 200, 200, defaults, { id: 'c', width: 60, height: 60 });

  const mergedOnce = mergeRemoteElements([a1, b1], [a2, c1]);
  assert.equal(mergedOnce.length, 3);
  assert.equal(mergedOnce.find((e) => e.id === 'a')?.x, 80);
  assert.equal(mergedOnce.find((e) => e.id === 'a')?.version, 2);

  // Applying older remote state must not overwrite newer local version
  const mergedStale = mergeRemoteElements(mergedOnce, [a1]);
  assert.equal(mergedStale.find((e) => e.id === 'a')?.x, 80);
  assert.equal(mergedStale.length, 3);
});

test('z-order bringToFront and sendToBack reorder cleanly', () => {
  const a = createElement('rectangle', 0, 0, defaults, { id: 'a' });
  const b = createElement('rectangle', 10, 10, defaults, { id: 'b' });
  const c = createElement('rectangle', 20, 20, defaults, { id: 'c' });

  const front = bringToFront([a, b, c], new Set(['a']));
  assert.deepEqual(
    front.map((e) => e.id),
    ['b', 'c', 'a'],
  );

  const back = sendToBack(front, new Set(['a']));
  assert.deepEqual(
    back.map((e) => e.id),
    ['a', 'b', 'c'],
  );
});

test('groupElements, expandSelectionWithGroups, and ungroupElements roundtrip', () => {
  const a = createElement('rectangle', 0, 0, defaults, { id: 'a' });
  const b = createElement('ellipse', 50, 50, defaults, { id: 'b' });
  const c = createElement('diamond', 100, 100, defaults, { id: 'c' });

  const grouped = groupElements([a, b, c], new Set(['a', 'b']));
  const expanded = expandSelectionWithGroups(grouped, new Set(['a']));
  assert.equal(expanded.has('a'), true);
  assert.equal(expanded.has('b'), true);
  assert.equal(expanded.has('c'), false);

  const ungrouped = ungroupElements(grouped, expanded);
  assert.equal(ungrouped[0].groupIds.length, 0);
  assert.equal(ungrouped[1].groupIds.length, 0);
});

test('duplicateElements creates new IDs and offsets coordinates', () => {
  const a = createElement('rectangle', 10, 20, defaults, { id: 'a', width: 40, height: 40 });
  const dup = duplicateElements([a], 25);
  assert.equal(dup.length, 1);
  assert.notEqual(dup[0].id, 'a');
  assert.equal(dup[0].x, 35);
  assert.equal(dup[0].y, 45);
});

test('exportToExcalidrawJSON and parseExcalidrawJSON preserve elements and appState', () => {
  const a = createElement('text', 30, 40, defaults, {
    id: 'txt1',
    text: 'Hello Studio',
    width: 120,
    height: 30,
  });
  const deleted = createElement('rectangle', 0, 0, defaults, {
    id: 'del1',
    isDeleted: true,
  });

  const json = exportToExcalidrawJSON([a, deleted], '#f8f9fa', 20);
  const parsed = parseExcalidrawJSON(json);
  assert.equal(parsed.elements.length, 1);
  assert.equal(parsed.elements[0].text, 'Hello Studio');
  assert.equal(parsed.viewBackgroundColor, '#f8f9fa');
  assert.equal(parsed.gridSize, 20);
});
