import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { ExcalidrawElement } from './src/types/excalidraw.ts';
import { mergeRemoteElements } from './src/engine/sceneOps.ts';

interface PeerClient {
  ws: WebSocket;
  id: string;
  username: string;
  color: string;
  pointer: { x: number; y: number } | null;
  selectedElementIds: string[];
}

interface RoomState {
  id: string;
  elements: ExcalidrawElement[];
  viewBackgroundColor?: string;
  peers: Map<string, PeerClient>;
  lastActiveAt: number;
}

const rooms = new Map<string, RoomState>();

function getOrCreateRoom(roomId: string): RoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      id: roomId,
      elements: [],
      peers: new Map(),
      lastActiveAt: Date.now(),
    };
    rooms.set(roomId, room);
  }
  room.lastActiveAt = Date.now();
  return room;
}

function serializeCollaborator(peer: PeerClient) {
  return {
    id: peer.id,
    username: peer.username,
    color: peer.color,
    pointer: peer.pointer,
    selectedElementIds: peer.selectedElementIds,
  };
}

function broadcastToRoom(
  room: RoomState,
  payload: Record<string, unknown>,
  excludeUserId?: string,
) {
  const msg = JSON.stringify(payload);
  for (const peer of room.peers.values()) {
    if (excludeUserId && peer.id === excludeUserId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(msg);
    }
  }
}

// Cleanup empty rooms older than 2 hours
setInterval(() => {
  const now = Date.now();
  for (const [id, room] of rooms.entries()) {
    if (room.peers.size === 0 && now - room.lastActiveAt > 2 * 60 * 60 * 1000) {
      rooms.delete(id);
    }
  }
}, 10 * 60 * 1000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:roomId', (req, res) => {
    const room = rooms.get(req.params.roomId);
    res.json({
      exists: Boolean(room),
      peersCount: room ? room.peers.size : 0,
      elementsCount: room ? room.elements.filter((e) => !e.isDeleted).length : 0,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoomId: string | null = null;
    let currentUserId: string | null = null;

    ws.on('message', (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'room:join') {
        const roomId = String(msg.roomId || '').trim().slice(0, 64);
        const userId = String(msg.userId || '').trim().slice(0, 64);
        if (!roomId || !userId) return;

        // Leave previous room if any
        if (currentRoomId && currentUserId) {
          const prevRoom = rooms.get(currentRoomId);
          if (prevRoom) {
            prevRoom.peers.delete(currentUserId);
            broadcastToRoom(prevRoom, { type: 'user:left', userId: currentUserId });
          }
        }

        currentRoomId = roomId;
        currentUserId = userId;
        const room = getOrCreateRoom(roomId);

        // If joining peer brought initial local elements into a brand-new empty room, seed the room
        if (
          room.elements.length === 0 &&
          Array.isArray(msg.initialElements) &&
          msg.initialElements.length > 0
        ) {
          room.elements = mergeRemoteElements([], msg.initialElements);
          if (typeof msg.viewBackgroundColor === 'string') {
            room.viewBackgroundColor = msg.viewBackgroundColor;
          }
        }

        const peer: PeerClient = {
          ws,
          id: userId,
          username: String(msg.username || 'Guest').slice(0, 32),
          color: String(msg.color || '#1971c2').slice(0, 24),
          pointer: null,
          selectedElementIds: [],
        };
        room.peers.set(userId, peer);

        const collaborators = Array.from(room.peers.values())
          .filter((p) => p.id !== userId)
          .map(serializeCollaborator);

        ws.send(
          JSON.stringify({
            type: 'room:init',
            roomId,
            elements: room.elements,
            viewBackgroundColor: room.viewBackgroundColor,
            collaborators,
          }),
        );

        broadcastToRoom(
          room,
          {
            type: 'user:joined',
            collaborator: serializeCollaborator(peer),
          },
          userId,
        );
        return;
      }

      if (!currentRoomId || !currentUserId) return;
      const room = rooms.get(currentRoomId);
      if (!room) return;
      room.lastActiveAt = Date.now();

      if (msg.type === 'elements:update' && Array.isArray(msg.elements)) {
        room.elements = mergeRemoteElements(room.elements, msg.elements);
        broadcastToRoom(
          room,
          {
            type: 'elements:update',
            elements: msg.elements,
            senderId: currentUserId,
          },
          currentUserId,
        );
      } else if (msg.type === 'scene:replace' && Array.isArray(msg.elements)) {
        room.elements = msg.elements;
        if (typeof msg.viewBackgroundColor === 'string') {
          room.viewBackgroundColor = msg.viewBackgroundColor;
        }
        broadcastToRoom(
          room,
          {
            type: 'scene:replace',
            elements: room.elements,
            viewBackgroundColor: room.viewBackgroundColor,
            senderId: currentUserId,
          },
          currentUserId,
        );
      } else if (msg.type === 'cursor:move') {
        const peer = room.peers.get(currentUserId);
        if (!peer) return;
        peer.pointer = msg.pointer ?? null;
        peer.selectedElementIds = Array.isArray(msg.selectedElementIds)
          ? msg.selectedElementIds
          : [];
        broadcastToRoom(
          room,
          {
            type: 'cursor:move',
            userId: currentUserId,
            pointer: peer.pointer,
            selectedElementIds: peer.selectedElementIds,
          },
          currentUserId,
        );
      } else if (msg.type === 'user:update') {
        const peer = room.peers.get(currentUserId);
        if (!peer) return;
        if (typeof msg.username === 'string') {
          peer.username = msg.username.trim().slice(0, 32) || 'Guest';
        }
        if (typeof msg.color === 'string') {
          peer.color = msg.color.slice(0, 24);
        }
        broadcastToRoom(
          room,
          {
            type: 'user:update',
            collaborator: serializeCollaborator(peer),
          },
          currentUserId,
        );
      }
    });

    ws.on('close', () => {
      if (currentRoomId && currentUserId) {
        const room = rooms.get(currentRoomId);
        if (room) {
          room.peers.delete(currentUserId);
          room.lastActiveAt = Date.now();
          broadcastToRoom(room, { type: 'user:left', userId: currentUserId });
        }
      }
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Excalidraw Painting Studio running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
