import React, { useState } from 'react';
import { Check, Copy, LogOut, Play, Radio, Share2, Users, X } from 'lucide-react';
import { COLLABORATOR_COLORS, type Collaborator } from '../types/excalidraw';
import type { ConnectionStatus } from '../collab/useCollaboration';

interface CollaborationModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string | null;
  status: ConnectionStatus;
  collaborators: Collaborator[];
  profile: { username: string; color: string };
  onStartSession: (customRoomId?: string) => void;
  onLeaveSession: () => void;
  onUpdateProfile: (name: string, color?: string) => void;
}

export const CollaborationModal: React.FC<CollaborationModalProps> = ({
  isOpen,
  onClose,
  roomId,
  status,
  collaborators,
  profile,
  onStartSession,
  onLeaveSession,
  onUpdateProfile,
}) => {
  const [nameInput, setNameInput] = useState(profile.username);
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const shareUrl =
    typeof window !== 'undefined' && roomId
      ? `${window.location.origin}${window.location.pathname}#room=${roomId}`
      : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinInput.trim();
    if (!raw) return;
    const match = raw.match(/room=([a-zA-Z0-9_-]+)/);
    const target = match ? match[1] : raw.replace(/[^a-zA-Z0-9_-]/g, '');
    if (target) {
      onStartSession(target);
      setJoinInput('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="collab-modal-title"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="excalidraw-island w-full max-w-md rounded-2xl p-6 text-[var(--text-primary)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)] flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h2 id="collab-modal-title" className="text-base font-bold">
                Live collaboration
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Instant guest access — no login required
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close live collaboration"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Guest Profile */}
        <div className="mb-4 p-3 rounded-xl bg-[var(--surface-muted)]">
          <label
            htmlFor="guest-name-input"
            className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
          >
            Your guest display name
          </label>
          <div className="flex items-center gap-2">
            <input
              id="guest-name-input"
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                onUpdateProfile(e.target.value);
              }}
              placeholder="Guest name"
              className="flex-1 h-9 px-3 rounded-lg bg-[var(--island-bg)] border border-[var(--divider)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            />
            <div className="flex items-center gap-1">
              {COLLABORATOR_COLORS.slice(0, 5).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Guest color ${c}`}
                  onClick={() => onUpdateProfile(nameInput, c)}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    profile.color === c
                      ? 'ring-2 ring-[var(--text-primary)] ring-offset-1 scale-110'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        {!roomId ? (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Invite anyone to draw on this canvas together in real time. Guests
              join straight into the room via the link with zero sign-up.
            </p>

            <button
              type="button"
              onClick={() => onStartSession()}
              className="w-full h-10 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              Start live session
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[var(--divider)]" />
              <span className="shrink mx-3 text-[11px] text-[var(--text-secondary)]">
                or join an existing room
              </span>
              <div className="flex-grow border-t border-[var(--divider)]" />
            </div>

            <form onSubmit={handleJoinSubmit} className="flex gap-2">
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Paste room code or #room=... link"
                aria-label="Room code or link"
                className="flex-1 h-9 px-3 rounded-lg bg-[var(--surface-muted)] border border-[var(--divider)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              />
              <button
                type="submit"
                disabled={!joinInput.trim()}
                className="px-4 h-9 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] border border-[var(--divider)] text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
              >
                Join room
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
              <span className="flex items-center gap-2 font-medium">
                <Radio className="w-3.5 h-3.5" />
                {status === 'connected'
                  ? `Live room active · ${roomId}`
                  : `Connecting to room ${roomId}...`}
              </span>
              <span className="tabular-nums font-semibold">
                {collaborators.length + 1} online
              </span>
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Shareable guest link
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Shareable room link"
                  onFocus={(e) => e.target.select()}
                  className="flex-1 h-9 px-3 rounded-lg bg-[var(--surface-muted)] border border-[var(--divider)] text-xs font-mono truncate"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="h-9 px-3.5 rounded-lg bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy link
                    </>
                  )}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] mb-2">
                <Users className="w-3.5 h-3.5" />
                <span>Participants ({collaborators.length + 1})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] text-xs font-medium flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: profile.color }}
                  />
                  <span>{profile.username} (You)</span>
                </div>
                {collaborators.map((c) => (
                  <div
                    key={c.id}
                    className="px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] text-xs font-medium flex items-center gap-1.5"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: c.color }}
                    />
                    <span>{c.username}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onLeaveSession}
              className="w-full h-9 rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Stop session
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
