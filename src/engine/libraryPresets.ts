import type { ExcalidrawElement, ToolDefaults } from '../types/excalidraw';
import { createElement } from './sceneOps';

export interface LibraryItem {
  id: string;
  name: string;
  category: 'Shapes' | 'Diagrams' | 'UI';
  build: (cx: number, cy: number, defaults: ToolDefaults) => ExcalidrawElement[];
}

export const LIBRARY_ITEMS: LibraryItem[] = [
  {
    id: 'sticky-note',
    name: 'Sticky Note',
    category: 'Diagrams',
    build: (cx, cy, d) => {
      const gid = `lib_${Date.now()}`;
      return [
        createElement('rectangle', cx - 80, cy - 60, d, {
          width: 160,
          height: 120,
          strokeColor: '#f08c00',
          backgroundColor: '#ffec99',
          fillStyle: 'solid',
          roundness: 'round',
          groupIds: [gid],
        }),
        createElement('text', cx - 60, cy - 16, d, {
          width: 120,
          height: 30,
          text: 'Idea note',
          fontSize: 22,
          fontFamily: 'hand',
          textAlign: 'center',
          strokeColor: '#1e1e1e',
          groupIds: [gid],
        }),
      ];
    },
  },
  {
    id: 'process-box',
    name: 'Process Node',
    category: 'Diagrams',
    build: (cx, cy, d) => {
      const gid = `lib_${Date.now()}`;
      return [
        createElement('rectangle', cx - 85, cy - 35, d, {
          width: 170,
          height: 70,
          strokeColor: '#1971c2',
          backgroundColor: '#a5d8ff',
          fillStyle: 'hachure',
          roundness: 'round',
          groupIds: [gid],
        }),
        createElement('text', cx - 65, cy - 14, d, {
          width: 130,
          height: 28,
          text: 'Process Step',
          fontSize: 20,
          fontFamily: 'hand',
          textAlign: 'center',
          strokeColor: '#1e1e1e',
          groupIds: [gid],
        }),
      ];
    },
  },
  {
    id: 'decision-node',
    name: 'Decision Diamond',
    category: 'Diagrams',
    build: (cx, cy, d) => {
      const gid = `lib_${Date.now()}`;
      return [
        createElement('diamond', cx - 75, cy - 55, d, {
          width: 150,
          height: 110,
          strokeColor: '#6741d9',
          backgroundColor: '#d0bfff',
          fillStyle: 'hachure',
          roundness: 'round',
          groupIds: [gid],
        }),
        createElement('text', cx - 45, cy - 14, d, {
          width: 90,
          height: 28,
          text: 'Valid?',
          fontSize: 20,
          fontFamily: 'hand',
          textAlign: 'center',
          strokeColor: '#1e1e1e',
          groupIds: [gid],
        }),
      ];
    },
  },
  {
    id: 'database-cylinder',
    name: 'Database',
    category: 'Diagrams',
    build: (cx, cy, d) => {
      const gid = `lib_${Date.now()}`;
      return [
        createElement('rectangle', cx - 55, cy - 45, d, {
          width: 110,
          height: 95,
          strokeColor: '#2f9e44',
          backgroundColor: '#b2f2bb',
          fillStyle: 'hachure',
          roundness: 'sharp',
          groupIds: [gid],
        }),
        createElement('ellipse', cx - 55, cy - 62, d, {
          width: 110,
          height: 34,
          strokeColor: '#2f9e44',
          backgroundColor: '#b2f2bb',
          fillStyle: 'solid',
          groupIds: [gid],
        }),
        createElement('text', cx - 40, cy - 4, d, {
          width: 80,
          height: 28,
          text: 'Store',
          fontSize: 20,
          fontFamily: 'hand',
          textAlign: 'center',
          strokeColor: '#1e1e1e',
          groupIds: [gid],
        }),
      ];
    },
  },
  {
    id: 'browser-card',
    name: 'Browser Window',
    category: 'UI',
    build: (cx, cy, d) => {
      const gid = `lib_${Date.now()}`;
      return [
        createElement('rectangle', cx - 130, cy - 85, d, {
          width: 260,
          height: 170,
          strokeColor: '#1e1e1e',
          backgroundColor: 'transparent',
          roundness: 'round',
          groupIds: [gid],
        }),
        createElement('line', cx - 130, cy - 52, d, {
          width: 260,
          height: 1,
          points: [
            [0, 0],
            [260, 0],
          ],
          strokeColor: '#1e1e1e',
          groupIds: [gid],
        }),
        createElement('ellipse', cx - 114, cy - 73, d, {
          width: 10,
          height: 10,
          strokeColor: '#e03131',
          backgroundColor: '#ffc9c9',
          fillStyle: 'solid',
          groupIds: [gid],
        }),
        createElement('ellipse', cx - 98, cy - 73, d, {
          width: 10,
          height: 10,
          strokeColor: '#f08c00',
          backgroundColor: '#ffec99',
          fillStyle: 'solid',
          groupIds: [gid],
        }),
        createElement('ellipse', cx - 82, cy - 73, d, {
          width: 10,
          height: 10,
          strokeColor: '#2f9e44',
          backgroundColor: '#b2f2bb',
          fillStyle: 'solid',
          groupIds: [gid],
        }),
      ];
    },
  },
  {
    id: 'callout-badge',
    name: 'Highlight Circle',
    category: 'Shapes',
    build: (cx, cy, d) => {
      const gid = `lib_${Date.now()}`;
      return [
        createElement('ellipse', cx - 45, cy - 45, d, {
          width: 90,
          height: 90,
          strokeColor: '#e03131',
          backgroundColor: '#ffc9c9',
          fillStyle: 'cross-hatch',
          groupIds: [gid],
        }),
        createElement('text', cx - 22, cy - 14, d, {
          width: 44,
          height: 28,
          text: '01',
          fontSize: 24,
          fontFamily: 'hand',
          textAlign: 'center',
          strokeColor: '#1e1e1e',
          groupIds: [gid],
        }),
      ];
    },
  },
];
