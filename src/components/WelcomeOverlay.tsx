import React from 'react';
import { FolderOpen, HelpCircle, Users } from 'lucide-react';

interface WelcomeOverlayProps {
  visible: boolean;
  onOpenFile: () => void;
  onOpenCollab: () => void;
  onOpenShortcuts: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  visible,
  onOpenFile,
  onOpenCollab,
  onOpenShortcuts,
}) => {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center flex flex-col items-center gap-4">
        <div className="font-hand text-3xl sm:text-4xl font-semibold text-[#b8b8c2] dark:text-[#555562] tracking-wide">
          Excalidraw Painting Studio
        </div>
        <p className="text-xs sm:text-sm text-[#8e8e9a] dark:text-[#6f6f7e] max-w-sm leading-relaxed">
          Pick any tool above and drag to sketch on the infinite canvas. All
          drawings save locally, or invite guests to draw together live.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onOpenFile}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-1.5 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Open file
          </button>
          <button
            type="button"
            onClick={onOpenCollab}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/50 flex items-center gap-1.5 transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
            Live collaboration
          </button>
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-1.5 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Shortcuts
          </button>
        </div>
      </div>
    </div>
  );
};
