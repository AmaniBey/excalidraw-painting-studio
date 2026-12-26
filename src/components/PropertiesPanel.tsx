import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Group,
  Trash2,
  Ungroup,
} from 'lucide-react';
import {
  BACKGROUND_PALETTE,
  STROKE_PALETTE,
  type Arrowhead,
  type ExcalidrawElement,
  type FillStyle,
  type FontFamily,
  type Roundness,
  type StrokeStyle,
  type TextAlign,
  type ToolDefaults,
  type ToolType,
} from '../types/excalidraw';

interface PropertiesPanelProps {
  activeTool: ToolType;
  selectedElements: ExcalidrawElement[];
  defaults: ToolDefaults;
  onUpdateProperties: (patch: Partial<ExcalidrawElement>) => void;
  onBringToFront: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onSendToBack: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onFlipH: () => void;
  onFlipV: () => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  activeTool,
  selectedElements,
  defaults,
  onUpdateProperties,
  onBringToFront,
  onBringForward,
  onSendBackward,
  onSendToBack,
  onDuplicate,
  onDelete,
  onGroup,
  onUngroup,
  onFlipH,
  onFlipV,
}) => {
  const showForTool = [
    'rectangle',
    'diamond',
    'ellipse',
    'arrow',
    'line',
    'freedraw',
    'text',
  ].includes(activeTool);

  if (!showForTool && selectedElements.length === 0) {
    return null;
  }

  const target = selectedElements[0];
  const strokeColor = target ? target.strokeColor : defaults.strokeColor;
  const backgroundColor = target ? target.backgroundColor : defaults.backgroundColor;
  const fillStyle = target ? target.fillStyle : defaults.fillStyle;
  const strokeWidth = target ? target.strokeWidth : defaults.strokeWidth;
  const strokeStyle = target ? target.strokeStyle : defaults.strokeStyle;
  const roughness = target ? target.roughness : defaults.roughness;
  const roundness = target ? target.roundness : defaults.roundness;
  const opacity = target ? target.opacity : defaults.opacity;
  const fontFamily = target?.fontFamily ?? defaults.fontFamily;
  const fontSize = target?.fontSize ?? defaults.fontSize;
  const textAlign = target?.textAlign ?? defaults.textAlign;
  const startArrowhead = target?.startArrowhead ?? defaults.startArrowhead;
  const endArrowhead = target?.endArrowhead ?? defaults.endArrowhead;

  const isText =
    activeTool === 'text' || selectedElements.some((e) => e.type === 'text');
  const isArrow =
    activeTool === 'arrow' || selectedElements.some((e) => e.type === 'arrow');
  const hasFillShape =
    ['rectangle', 'diamond', 'ellipse'].includes(activeTool) ||
    selectedElements.some((e) =>
      ['rectangle', 'diamond', 'ellipse'].includes(e.type),
    );
  const hasEdges =
    ['rectangle', 'diamond', 'line', 'arrow', 'image'].includes(activeTool) ||
    selectedElements.some((e) =>
      ['rectangle', 'diamond', 'line', 'arrow', 'image'].includes(e.type),
    );
  const hasStrokeOpts =
    ['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'freedraw'].includes(
      activeTool,
    ) ||
    selectedElements.some((e) => e.type !== 'text' && e.type !== 'image');

  const canGroup = selectedElements.length >= 2;
  const canUngroup = selectedElements.some((e) => e.groupIds.length > 0);

  return (
    <aside
      aria-label="Element properties"
      className="fixed left-3 top-16 bottom-28 md:bottom-16 z-20 w-[218px] pointer-events-none hidden sm:flex flex-col"
    >
      <div className="excalidraw-island pointer-events-auto rounded-xl p-3 flex flex-col gap-3 overflow-y-auto thin-scroll max-h-full text-[var(--text-primary)]">
        {/* Stroke color */}
        <div>
          <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
            Stroke
          </div>
          <div className="flex items-center gap-1.5">
            {STROKE_PALETTE.slice(0, 5).map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Stroke color ${color}`}
                onClick={() => onUpdateProperties({ strokeColor: color })}
                className={`w-6 h-6 rounded-md border transition-transform ${
                  strokeColor.toLowerCase() === color.toLowerCase()
                    ? 'ring-2 ring-[var(--brand-primary)] ring-offset-1 scale-105'
                    : 'border-black/15 dark:border-white/15 hover:scale-105'
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
            <div className="w-px h-5 bg-[var(--divider)] mx-0.5" />
            <label
              title="Custom stroke color"
              className="w-6 h-6 rounded-md border border-black/15 dark:border-white/15 cursor-pointer overflow-hidden relative shrink-0"
              style={{ backgroundColor: strokeColor }}
            >
              <input
                type="color"
                aria-label="Custom stroke color"
                value={strokeColor.startsWith('#') ? strokeColor : '#1e1e1e'}
                onChange={(e) => onUpdateProperties({ strokeColor: e.target.value })}
                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Background color */}
        {hasFillShape && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Background
            </div>
            <div className="flex items-center gap-1.5">
              {BACKGROUND_PALETTE.slice(0, 5).map((color) => {
                const isTransparent = color === 'transparent';
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Background color ${color}`}
                    onClick={() => onUpdateProperties({ backgroundColor: color })}
                    className={`w-6 h-6 rounded-md border transition-transform ${
                      backgroundColor.toLowerCase() === color.toLowerCase()
                        ? 'ring-2 ring-[var(--brand-primary)] ring-offset-1 scale-105'
                        : 'border-black/15 dark:border-white/15 hover:scale-105'
                    }`}
                    style={
                      isTransparent
                        ? {
                            backgroundImage:
                              'linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)',
                            backgroundSize: '8px 8px',
                            backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                          }
                        : { backgroundColor: color }
                    }
                  />
                );
              })}
              <div className="w-px h-5 bg-[var(--divider)] mx-0.5" />
              <label
                title="Custom background color"
                className="w-6 h-6 rounded-md border border-black/15 dark:border-white/15 cursor-pointer overflow-hidden relative shrink-0"
                style={{
                  backgroundColor:
                    backgroundColor === 'transparent' ? '#ffffff' : backgroundColor,
                }}
              >
                <input
                  type="color"
                  aria-label="Custom background color"
                  value={
                    backgroundColor.startsWith('#') ? backgroundColor : '#ffffff'
                  }
                  onChange={(e) =>
                    onUpdateProperties({ backgroundColor: e.target.value })
                  }
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {/* Fill style */}
        {hasFillShape && backgroundColor !== 'transparent' && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Fill
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'hachure', label: 'Hachure' },
                  { id: 'cross-hatch', label: 'Cross' },
                  { id: 'solid', label: 'Solid' },
                ] as { id: FillStyle; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onUpdateProperties({ fillStyle: item.id })}
                  className={`h-8 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                    fillStyle === item.id
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stroke width */}
        {hasStrokeOpts && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Stroke width
            </div>
            <div className="grid grid-cols-3 gap-1">
              {[
                { val: 1, label: 'Thin', lineH: 'h-[1.5px]' },
                { val: 2, label: 'Bold', lineH: 'h-[2.5px]' },
                { val: 4, label: 'Extra bold', lineH: 'h-[4px]' },
              ].map((w) => (
                <button
                  key={w.val}
                  type="button"
                  aria-label={`Stroke width ${w.label}`}
                  onClick={() => onUpdateProperties({ strokeWidth: w.val })}
                  className={`h-8 rounded-lg flex items-center justify-center transition-colors ${
                    strokeWidth === w.val
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className={`w-4 ${w.lineH} bg-current rounded-full`} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stroke style */}
        {hasStrokeOpts && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Stroke style
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'solid', label: 'Solid', text: '—' },
                  { id: 'dashed', label: 'Dashed', text: '- -' },
                  { id: 'dotted', label: 'Dotted', text: '···' },
                ] as { id: StrokeStyle; label: string; text: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Stroke style ${s.label}`}
                  onClick={() => onUpdateProperties({ strokeStyle: s.id })}
                  className={`h-8 rounded-lg text-xs font-bold flex items-center justify-center transition-colors ${
                    strokeStyle === s.id
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {s.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Sloppiness */}
        {hasStrokeOpts && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Sloppiness
            </div>
            <div className="grid grid-cols-3 gap-1">
              {[
                {
                  val: 0,
                  label: 'Architect',
                  path: 'M3 10 L21 10',
                },
                {
                  val: 1,
                  label: 'Artist',
                  path: 'M3 10 Q 9 6, 12 10 T 21 10',
                },
                {
                  val: 2,
                  label: 'Cartoonist',
                  path: 'M3 11 Q 6 4, 9 10 T 15 10 T 21 9',
                },
              ].map((r) => (
                <button
                  key={r.val}
                  type="button"
                  title={r.label}
                  aria-label={`Sloppiness ${r.label}`}
                  onClick={() => onUpdateProperties({ roughness: r.val })}
                  className={`h-8 rounded-lg flex items-center justify-center transition-colors ${
                    roughness === r.val
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <svg
                    viewBox="0 0 24 20"
                    className="w-5 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  >
                    <path d={r.path} />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Edges */}
        {hasEdges && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Edges
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'sharp', label: 'Sharp' },
                  { id: 'round', label: 'Round' },
                ] as { id: Roundness; label: string }[]
              ).map((edge) => (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => onUpdateProperties({ roundness: edge.id })}
                  className={`h-8 rounded-lg text-[11px] font-medium transition-colors ${
                    roundness === edge.id
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {edge.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Arrowheads */}
        {isArrow && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Arrowheads
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-1 text-[10px] text-[var(--text-secondary)]">
                Start
                <select
                  aria-label="Start arrowhead"
                  value={startArrowhead}
                  onChange={(e) =>
                    onUpdateProperties({
                      startArrowhead: e.target.value as Arrowhead,
                    })
                  }
                  className="h-7 rounded-md px-1.5 text-xs bg-[var(--surface-muted)] text-[var(--text-primary)] border border-[var(--divider)]"
                >
                  <option value="none">None</option>
                  <option value="arrow">Arrow</option>
                  <option value="triangle">Triangle</option>
                  <option value="bar">Bar</option>
                  <option value="dot">Dot</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[10px] text-[var(--text-secondary)]">
                End
                <select
                  aria-label="End arrowhead"
                  value={endArrowhead}
                  onChange={(e) =>
                    onUpdateProperties({
                      endArrowhead: e.target.value as Arrowhead,
                    })
                  }
                  className="h-7 rounded-md px-1.5 text-xs bg-[var(--surface-muted)] text-[var(--text-primary)] border border-[var(--divider)]"
                >
                  <option value="none">None</option>
                  <option value="arrow">Arrow</option>
                  <option value="triangle">Triangle</option>
                  <option value="bar">Bar</option>
                  <option value="dot">Dot</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {/* Text controls */}
        {isText && (
          <>
            <div>
              <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Font family
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'hand', label: 'Hand' },
                    { id: 'sans', label: 'Normal' },
                    { id: 'mono', label: 'Code' },
                  ] as { id: FontFamily; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdateProperties({ fontFamily: f.id })}
                    className={`h-8 rounded-lg text-[11px] font-medium transition-colors ${
                      fontFamily === f.id
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                        : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Font size
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[
                  { size: 16, label: 'S' },
                  { size: 20, label: 'M' },
                  { size: 28, label: 'L' },
                  { size: 36, label: 'XL' },
                ].map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => onUpdateProperties({ fontSize: s.size })}
                    className={`h-8 rounded-lg text-[11px] font-medium transition-colors ${
                      fontSize === s.size
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                        : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Text align
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'left', icon: AlignLeft },
                    { id: 'center', icon: AlignCenter },
                    { id: 'right', icon: AlignRight },
                  ] as { id: TextAlign; icon: React.FC<{ className?: string }> }[]
                ).map((a) => {
                  const Icon = a.icon;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      aria-label={`Align ${a.id}`}
                      onClick={() => onUpdateProperties({ textAlign: a.id })}
                      className={`h-8 rounded-lg flex items-center justify-center transition-colors ${
                        textAlign === a.id
                          ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                          : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Opacity */}
        <div>
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)] mb-1">
            <span>Opacity</span>
            <span className="tabular-nums">{opacity}%</span>
          </div>
          <input
            type="range"
            aria-label="Opacity"
            min={10}
            max={100}
            step={5}
            value={opacity}
            onChange={(e) =>
              onUpdateProperties({ opacity: Number(e.target.value) })
            }
            className="w-full accent-[var(--brand-primary)] cursor-pointer"
          />
        </div>

        {/* Layers & Actions when elements are selected */}
        {selectedElements.length > 0 && (
          <>
            <div>
              <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Layers
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  title="Send to back"
                  aria-label="Send to back"
                  onClick={onSendToBack}
                  className="h-8 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-center"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Send backward"
                  aria-label="Send backward"
                  onClick={onSendBackward}
                  className="h-8 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-center"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Bring forward"
                  aria-label="Bring forward"
                  onClick={onBringForward}
                  className="h-8 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-center"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Bring to front"
                  aria-label="Bring to front"
                  onClick={onBringToFront}
                  className="h-8 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-center"
                >
                  <ArrowUpToLine className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Actions
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  title="Duplicate (Ctrl+D)"
                  aria-label="Duplicate selection"
                  onClick={onDuplicate}
                  className="h-8 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-center"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Flip horizontal"
                  aria-label="Flip horizontal"
                  onClick={onFlipH}
                  className="h-8 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-center"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Flip vertical"
                  aria-label="Flip vertical"
                  onClick={onFlipV}
                  className="h-8 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-center"
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete (Del)"
                  aria-label="Delete selection"
                  onClick={onDelete}
                  className="h-8 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20 flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {(canGroup || canUngroup) && (
                <div className="grid grid-cols-2 gap-1 mt-1">
                  {canGroup && (
                    <button
                      type="button"
                      onClick={onGroup}
                      className="h-7 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] text-[11px] font-medium flex items-center justify-center gap-1"
                    >
                      <Group className="w-3.5 h-3.5" />
                      Group
                    </button>
                  )}
                  {canUngroup && (
                    <button
                      type="button"
                      onClick={onUngroup}
                      className="h-7 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] text-[11px] font-medium flex items-center justify-center gap-1"
                    >
                      <Ungroup className="w-3.5 h-3.5" />
                      Ungroup
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
