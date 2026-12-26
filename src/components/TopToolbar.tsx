import React from 'react';
import {
  ArrowRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  Image as ImageIcon,
  Lock,
  Minus,
  MousePointer,
  Pencil,
  Sparkles,
  Square,
  Type,
  Unlock,
} from 'lucide-react';
import type { ToolType } from '../types/excalidraw';

interface TopToolbarProps {
  activeTool: ToolType;
  toolLocked: boolean;
  onSelectTool: (tool: ToolType) => void;
  onToggleLock: () => void;
  onTriggerImageUpload: () => void;
}

const TOOLS: {
  id: ToolType;
  label: string;
  shortcut?: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'hand', label: 'Hand (panning tool)', shortcut: 'H', icon: Hand },
  { id: 'selection', label: 'Selection', shortcut: '1', icon: MousePointer },
  { id: 'rectangle', label: 'Rectangle', shortcut: '2', icon: Square },
  { id: 'diamond', label: 'Diamond', shortcut: '3', icon: Diamond },
  { id: 'ellipse', label: 'Ellipse', shortcut: '4', icon: Circle },
  { id: 'arrow', label: 'Arrow', shortcut: '5', icon: ArrowRight },
  { id: 'line', label: 'Line', shortcut: '6', icon: Minus },
  { id: 'freedraw', label: 'Draw', shortcut: '7', icon: Pencil },
  { id: 'text', label: 'Text', shortcut: '8', icon: Type },
  { id: 'image', label: 'Insert image', shortcut: '9', icon: ImageIcon },
  { id: 'eraser', label: 'Eraser', shortcut: '0', icon: Eraser },
  { id: 'laser', label: 'Laser pointer', shortcut: 'K', icon: Sparkles },
];

export const TopToolbar: React.FC<TopToolbarProps> = ({
  activeTool,
  toolLocked,
  onSelectTool,
  onToggleLock,
  onTriggerImageUpload,
}) => {
  return (
    <nav
      aria-label="Drawing tools"
      className="fixed bottom-16 md:bottom-auto md:top-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-24px)]"
    >
      <div className="excalidraw-island rounded-xl px-1.5 py-1 flex items-center gap-0.5 overflow-x-auto thin-scroll">
        <button
          type="button"
          onClick={onToggleLock}
          title={toolLocked ? 'Unlock active tool (Q)' : 'Keep selected tool active after drawing (Q)'}
          aria-label={toolLocked ? 'Unlock active tool' : 'Lock active tool'}
          aria-pressed={toolLocked}
          className={`relative w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
            toolLocked
              ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          {toolLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
        </button>

        <div className="w-px h-6 bg-[var(--divider)] mx-1 shrink-0" />

        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <React.Fragment key={tool.id}>
              {tool.id === 'laser' && (
                <div className="w-px h-6 bg-[var(--divider)] mx-1 shrink-0" />
              )}
              <button
                type="button"
                onClick={() => {
                  if (tool.id === 'image') {
                    onTriggerImageUpload();
                  } else {
                    onSelectTool(tool.id);
                  }
                }}
                title={`${tool.label}${tool.shortcut ? ` — ${tool.shortcut}` : ''}`}
                aria-label={tool.label}
                aria-pressed={active}
                data-tool={tool.id}
                className={`relative w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <Icon className="w-[17px] h-[17px]" />
                {tool.shortcut && (
                  <span
                    className={`absolute bottom-0.5 right-1 text-[9px] leading-none font-medium tabular-nums ${
                      active ? 'opacity-90' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {tool.shortcut}
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
};
