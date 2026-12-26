import React from 'react';
import { Plus, X } from 'lucide-react';
import { LIBRARY_ITEMS, type LibraryItem } from '../engine/libraryPresets';

interface LibraryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertItem: (item: LibraryItem) => void;
}

export const LibraryDrawer: React.FC<LibraryDrawerProps> = ({
  isOpen,
  onClose,
  onInsertItem,
}) => {
  if (!isOpen) return null;

  return (
    <aside
      aria-label="Shape library"
      className="fixed top-16 right-3 bottom-16 w-64 z-20 excalidraw-island rounded-xl p-4 flex flex-col text-[var(--text-primary)]"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold">Library</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close library"
          className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[var(--text-secondary)] mb-3">
        Click any preset to insert it at the center of your canvas.
      </p>

      <div className="grid grid-cols-2 gap-2 overflow-y-auto thin-scroll pr-0.5">
        {LIBRARY_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onInsertItem(item)}
            className="p-2.5 rounded-xl bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] border border-[var(--divider)] flex flex-col items-center justify-center gap-2 text-center transition-colors group"
          >
            <div className="w-10 h-10 rounded-lg bg-[var(--island-bg)] border border-[var(--divider)] flex items-center justify-center text-[var(--brand-primary)]">
              <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
            </div>
            <span className="text-[11px] font-medium leading-tight">
              {item.name}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
};
