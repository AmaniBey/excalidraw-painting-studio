import { useCallback, useEffect, useRef, useState } from 'react';
import {
  COLLABORATOR_COLORS,
  type Collaborator,
  type ExcalidrawElement,
} from '../types/excalidraw';

const GUEST_ANIMALS = [
  'Fox',
  'Owl',
  'Otter',
  'Panda',
  'Lynx',
  'Koala',
  'Heron',
  'Finch',
  'Badger',
  'Falcon',
];

function getOrCreateGuestId(): string {
  const key = 'excalidraw_guest_tab_id';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

function getOrCreateGuestProfile(): { username: string; color: string } {
  const savedName = localStorage.getItem('excalidraw_guest_name');
  const savedColor = sessionStorage.getItem('excalidraw_guest_color');
  const username =
    savedName ||
    `Guest ${GUEST_ANIMALS[Math.floor(Math.random() * GUEST_ANIMALS.length)]}`;
  const color =
    savedColor ||
    COLLABORATOR_COLORS[Math.floor(Math.random() * COLLABORATOR_COLORS.length)];
  if (!savedName) localStorage.setItem('excalidraw_guest_name', username);
  if (!savedColor) sessionStorage.setItem('excalidraw_guest_color', color);
  return { username, color };
}

export function generateRoomCode(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 10; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

export function readRoomFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  const match = hash.match(/room=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

interface UseCollaborationOptions {
  onRoomInit: (elements: ExcalidrawElement[], viewBackgroundColor?: string) => void;
  onRemoteElements: (elements: ExcalidrawElement[]) => void;
  onRemoteSceneReplace: (
    elements: ExcalidrawElement[],
    viewBackgroundColor?: string,
  ) => void;
  getInitialElements: () => ExcalidrawElement[];
  getBackgroundColor: () => string;
}

export function useCollaboration(options: UseCollaborationOptions) {
  const [roomId, setRoomId] = useState<string | null>(() => readRoomFromHash());
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [profile, setProfile] = useState(getOrCreateGuestProfile);
  const userIdRef = useRef<string>(getOrCreateGuestId());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const lastCursorSentRef = useRef<number>(0);
  const pendingQueueRef = useRef<string[]>([]);

  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const disconnectSocket = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus('disconnected');
    setCollaborators([]);
  }, []);

  const connectToRoom = useCallback(
    (targetRoomId: string) => {
      disconnectSocket();
      setStatus('connecting');

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: targetRoomId,
            userId: userIdRef.current,
            username: profileRef.current.username,
            color: profileRef.current.color,
            initialElements: callbacksRef.current.getInitialElements(),
            viewBackgroundColor: callbacksRef.current.getBackgroundColor(),
          }),
        );
        while (pendingQueueRef.current.length > 0) {
          const queued = pendingQueueRef.current.shift();
          if (queued) ws.send(queued);
        }
      };

      ws.onmessage = (event) => {
        let msg: any;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'room:init') {
          setCollaborators(Array.isArray(msg.collaborators) ? msg.collaborators : []);
          if (Array.isArray(msg.elements)) {
            callbacksRef.current.onRoomInit(msg.elements, msg.viewBackgroundColor);
          }
        } else if (msg.type === 'elements:update' && Array.isArray(msg.elements)) {
          callbacksRef.current.onRemoteElements(msg.elements);
        } else if (msg.type === 'scene:replace' && Array.isArray(msg.elements)) {
          callbacksRef.current.onRemoteSceneReplace(
            msg.elements,
            msg.viewBackgroundColor,
          );
        } else if (msg.type === 'user:joined' && msg.collaborator) {
          setCollaborators((prev) => {
            const exists = prev.some((c) => c.id === msg.collaborator.id);
            return exists
              ? prev.map((c) => (c.id === msg.collaborator.id ? msg.collaborator : c))
              : [...prev, msg.collaborator];
          });
        } else if (msg.type === 'user:left' && msg.userId) {
          setCollaborators((prev) => prev.filter((c) => c.id !== msg.userId));
        } else if (msg.type === 'user:update' && msg.collaborator) {
          setCollaborators((prev) =>
            prev.map((c) =>
              c.id === msg.collaborator.id ? { ...c, ...msg.collaborator } : c,
            ),
          );
        } else if (msg.type === 'cursor:move' && msg.userId) {
          setCollaborators((prev) =>
            prev.map((c) =>
              c.id === msg.userId
                ? {
                    ...c,
                    pointer: msg.pointer ?? null,
                    selectedElementIds: msg.selectedElementIds ?? [],
                  }
                : c,
            ),
          );
        }
      };

      ws.onclose = () => {
        setStatus('disconnected');
        reconnectTimerRef.current = window.setTimeout(() => {
          if (window.location.hash.includes(`room=${targetRoomId}`)) {
            connectToRoom(targetRoomId);
          }
        }, 1800);
      };
    },
    [disconnectSocket],
  );

  useEffect(() => {
    if (roomId) {
      connectToRoom(roomId);
    } else {
      disconnectSocket();
    }
    return () => {
      disconnectSocket();
    };
  }, [roomId, connectToRoom, disconnectSocket]);

  useEffect(() => {
    const onHashChange = () => {
      const next = readRoomFromHash();
      setRoomId(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const sendPayload = useCallback(
    (payload: Record<string, unknown>, queueIfOffline = false) => {
      if (!roomId) return;
      const str = JSON.stringify(payload);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(str);
      } else if (queueIfOffline) {
        pendingQueueRef.current.push(str);
      }
    },
    [roomId],
  );

  const broadcastElements = useCallback(
    (elements: ExcalidrawElement[]) => {
      if (!roomId || elements.length === 0) return;
      sendPayload({ type: 'elements:update', elements }, true);
    },
    [roomId, sendPayload],
  );

  const broadcastSceneReplace = useCallback(
    (elements: ExcalidrawElement[], viewBackgroundColor?: string) => {
      if (!roomId) return;
      sendPayload(
        { type: 'scene:replace', elements, viewBackgroundColor },
        true,
      );
    },
    [roomId, sendPayload],
  );

  const broadcastCursor = useCallback(
    (pointer: { x: number; y: number } | null, selectedElementIds: string[]) => {
      if (!roomId) return;
      const now = Date.now();
      if (pointer !== null && now - lastCursorSentRef.current < 32) return;
      lastCursorSentRef.current = now;
      sendPayload({ type: 'cursor:move', pointer, selectedElementIds });
    },
    [roomId, sendPayload],
  );

  const startSession = useCallback((customRoomId?: string) => {
    const id = (customRoomId || generateRoomCode()).trim();
    window.location.hash = `room=${id}`;
    setRoomId(id);
    return id;
  }, []);

  const leaveSession = useCallback(() => {
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setRoomId(null);
    disconnectSocket();
  }, [disconnectSocket]);

  const updateProfile = useCallback(
    (username: string, color?: string) => {
      const nextName = username.trim().slice(0, 32) || 'Guest';
      const nextColor = color || profileRef.current.color;
      localStorage.setItem('excalidraw_guest_name', nextName);
      sessionStorage.setItem('excalidraw_guest_color', nextColor);
      setProfile({ username: nextName, color: nextColor });
      sendPayload({ type: 'user:update', username: nextName, color: nextColor });
    },
    [sendPayload],
  );

  return {
    roomId,
    status,
    collaborators,
    myUserId: userIdRef.current,
    profile,
    startSession,
    leaveSession,
    updateProfile,
    broadcastElements,
    broadcastSceneReplace,
    broadcastCursor,
  };
}
