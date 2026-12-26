import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TOOL_SHORTCUTS = [
  ['Hand (Pan)', 'H or Space + Drag'],
  ['Selection', '1 or V'],
  ['Rectangle', '2 or R'],
  ['Diamond', '3 or D'],
  ['Ellipse', '4 or O'],
  ['Arrow', '5 or A'],
  ['Line', '6 or L'],
  ['Freedraw', '7 or P'],
  ['Text', '8 or T'],
  ['Eraser', '0 or E'],
  ['Laser pointer', 'K'],
  ['Lock active tool', 'Q'],
];

const EDITOR_SHORTCUTS = [
  ['Undo', 'Ctrl / Cmd + Z'],
  ['Redo', 'Ctrl / Cmd + Y or Shift + Z'],
  ['Duplicate', 'Ctrl / Cmd + D'],
  ['Delete selected', 'Delete or Backspace'],
  ['Select all', 'Ctrl / Cmd + A'],
  ['Group / Ungroup', 'Ctrl / Cmd + G / Shift + G'],
  ['Bring forward / back', 'Ctrl + ] / Ctrl + ['],
  ['Zoom in / out', 'Ctrl + + / Ctrl + -'],
  ['Reset zoom', 'Ctrl + 0'],
  ['Show / hide grid', "Ctrl + '"],
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="excalidraw-island w-full max-w-2xl rounded-2xl p-6 text-[var(--text-primary)] max-h-[85vh] overflow-y-auto thin-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="shortcuts-title" className="text-base font-bold">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          <div>
            <h3 className="font-semibold text-[var(--text-secondary)] mb-2.5">
              Tools
            </h3>
            <div className="divide-y divide-[var(--divider)]">
              {TOOL_SHORTCUTS.map(([name, key]) => (
                <div key={name} className="py-2 flex items-center justify-between gap-2">
                  <span>{name}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--divider)] font-mono text-[11px] whitespace-nowrap">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text-secondary)] mb-2.5">
              Editor & Canvas
            </h3>
            <div className="divide-y divide-[var(--divider)]">
              {EDITOR_SHORTCUTS.map(([name, key]) => (
                <div key={name} className="py-2 flex items-center justify-between gap-2">
                  <span>{name}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--divider)] font-mono text-[11px] whitespace-nowrap">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
