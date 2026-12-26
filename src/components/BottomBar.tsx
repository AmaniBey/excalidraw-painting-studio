import React from 'react';
import { HelpCircle, Minus, Moon, Plus, Redo2, Sun, Undo2 } from 'lucide-react';

interface BottomBarProps {
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  theme: 'light' | 'dark';
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleTheme: () => void;
  onOpenShortcuts: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  zoom,
  canUndo,
  canRedo,
  theme,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onUndo,
  onRedo,
  onToggleTheme,
  onOpenShortcuts,
}) => {
  return (
    <>
      {/* Bottom-left: Zoom + Undo/Redo */}
      <div className="fixed bottom-3 left-3 z-20 flex items-center gap-2">
        <div className="excalidraw-island rounded-xl p-1 flex items-center text-[var(--text-primary)]">
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Zoom out"
            title="Zoom out (Ctrl+-)"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomReset}
            aria-label="Reset zoom"
            title="Reset zoom to 100% (Ctrl+0)"
            className="px-2.5 h-8 rounded-lg text-xs font-medium tabular-nums hover:bg-[var(--surface-hover)] transition-colors min-w-[52px]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Zoom in"
            title="Zoom in (Ctrl++)"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="excalidraw-island rounded-xl p-1 flex items-center text-[var(--text-primary)]">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom-right: Theme toggle + Keyboard Shortcuts Help */}
      <div className="fixed bottom-3 right-3 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="excalidraw-island w-10 h-10 rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="Help and keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          className="excalidraw-island w-10 h-10 rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </>
  );
};
