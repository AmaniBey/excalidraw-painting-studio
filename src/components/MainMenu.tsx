import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  Grid3X3,
  HelpCircle,
  ImageDown,
  Menu,
  Trash2,
  Users,
} from 'lucide-react';
import { CANVAS_BG_DARK, CANVAS_BG_LIGHT } from '../types/excalidraw';

interface MainMenuProps {
  theme: 'light' | 'dark';
  viewBackgroundColor: string;
  gridSize: number | null;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onOpenExport: () => void;
  onOpenCollab: () => void;
  onToggleGrid: () => void;
  onResetCanvas: () => void;
  onChangeBackground: (color: string) => void;
  onOpenShortcuts: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  theme,
  viewBackgroundColor,
  gridSize,
  onOpenFile,
  onSaveFile,
  onOpenExport,
  onOpenCollab,
  onToggleGrid,
  onResetCanvas,
  onChangeBackground,
  onOpenShortcuts,
}) => {
  const [open, setOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const bgPresets = theme === 'dark' ? CANVAS_BG_DARK : CANVAS_BG_LIGHT;

  return (
    <div ref={ref} className="fixed top-3 left-3 z-30">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Main menu"
        aria-expanded={open}
        className="excalidraw-island w-10 h-10 rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
      >
        <Menu className="w-[18px] h-[18px]" />
      </button>

      {open && (
        <div
          role="menu"
          className="excalidraw-island mt-2 w-60 rounded-xl p-1.5 flex flex-col gap-0.5 text-[13px] text-[var(--text-primary)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenFile();
            }}
            className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 hover:bg-[var(--surface-hover)] text-left transition-colors"
          >
            <FolderOpen className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="flex-1">Open</span>
            <span className="text-[11px] text-[var(--text-secondary)]">Ctrl+O</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSaveFile();
            }}
            className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 hover:bg-[var(--surface-hover)] text-left transition-colors"
          >
            <Download className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="flex-1">Save to...</span>
            <span className="text-[11px] text-[var(--text-secondary)]">.excalidraw</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenExport();
            }}
            className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 hover:bg-[var(--surface-hover)] text-left transition-colors"
          >
            <ImageDown className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="flex-1">Export image...</span>
            <span className="text-[11px] text-[var(--text-secondary)]">PNG / SVG</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenCollab();
            }}
            className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 hover:bg-[var(--surface-hover)] text-left transition-colors"
          >
            <Users className="w-4 h-4 text-[var(--brand-primary)]" />
            <span className="flex-1">Live collaboration...</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleGrid();
            }}
            className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 hover:bg-[var(--surface-hover)] text-left transition-colors"
          >
            <Grid3X3 className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="flex-1">Show grid</span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {gridSize ? 'On' : 'Off'}
            </span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => setConfirmClear(true)}
              className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 hover:bg-red-500/10 text-red-600 dark:text-red-400 text-left transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span className="flex-1">Reset the canvas</span>
            </button>
          ) : (
            <div className="px-2.5 py-2 rounded-lg bg-red-500/10 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-red-600 dark:text-red-400">
                Clear all?
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 text-xs rounded-md hover:bg-black/5 dark:hover:bg-white/10"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetCanvas();
                    setConfirmClear(false);
                    setOpen(false);
                  }}
                  className="px-2 py-1 text-xs rounded-md bg-red-600 text-white hover:bg-red-700"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="h-px bg-[var(--divider)] my-1.5" />

          <div className="px-2.5 py-1.5">
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-2">
              Canvas background
            </div>
            <div className="flex items-center gap-1.5">
              {bgPresets.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Canvas background ${c}`}
                  onClick={() => onChangeBackground(c)}
                  className={`w-6 h-6 rounded-md border transition-transform ${
                    viewBackgroundColor.toLowerCase() === c.toLowerCase()
                      ? 'ring-2 ring-[var(--brand-primary)] ring-offset-1 scale-105'
                      : 'border-black/15 dark:border-white/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <label
                title="Custom canvas background"
                className="w-6 h-6 rounded-md border border-black/15 dark:border-white/15 cursor-pointer overflow-hidden relative shrink-0"
                style={{ backgroundColor: viewBackgroundColor }}
              >
                <input
                  type="color"
                  aria-label="Custom canvas background"
                  value={viewBackgroundColor}
                  onChange={(e) => onChangeBackground(e.target.value)}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="h-px bg-[var(--divider)] my-1" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenShortcuts();
            }}
            className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 hover:bg-[var(--surface-hover)] text-left transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="flex-1">Keyboard shortcuts</span>
            <span className="text-[11px] text-[var(--text-secondary)]">?</span>
          </button>
        </div>
      )}
    </div>
  );
};
