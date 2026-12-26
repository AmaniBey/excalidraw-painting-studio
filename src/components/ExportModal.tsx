import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, X } from 'lucide-react';
import type { ExcalidrawElement } from '../types/excalidraw';
import { exportSceneToPNG, exportSceneToSVG } from '../engine/renderer';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  elements: ExcalidrawElement[];
  viewBackgroundColor: string;
  theme: 'light' | 'dark';
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  elements,
  viewBackgroundColor,
  theme,
}) => {
  const [withBackground, setWithBackground] = useState(true);
  const [exportDark, setExportDark] = useState(theme === 'dark');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setExportDark(theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (!isOpen) return;
    let activeUrl: string | null = null;
    const bg =
      exportDark && viewBackgroundColor === '#ffffff'
        ? '#121212'
        : !exportDark && viewBackgroundColor === '#121212'
          ? '#ffffff'
          : viewBackgroundColor;

    exportSceneToPNG(elements, {
      withBackground,
      backgroundColor: bg,
      theme: exportDark ? 'dark' : 'light',
      scale: 1,
    }).then((blob) => {
      if (!blob) {
        setPreviewUrl(null);
        return;
      }
      activeUrl = URL.createObjectURL(blob);
      setPreviewUrl(activeUrl);
    });

    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [isOpen, elements, withBackground, exportDark, viewBackgroundColor]);

  if (!isOpen) return null;

  const effectiveBg =
    exportDark && viewBackgroundColor === '#ffffff'
      ? '#121212'
      : !exportDark && viewBackgroundColor === '#121212'
        ? '#ffffff'
        : viewBackgroundColor;

  const activeCount = elements.filter((e) => !e.isDeleted).length;

  const handleDownloadPNG = async () => {
    const blob = await exportSceneToPNG(elements, {
      withBackground,
      backgroundColor: effectiveBg,
      theme: exportDark ? 'dark' : 'light',
      scale,
    });
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `excalidraw-studio-${Date.now()}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPNG = async () => {
    const blob = await exportSceneToPNG(elements, {
      withBackground,
      backgroundColor: effectiveBg,
      theme: exportDark ? 'dark' : 'light',
      scale,
    });
    if (!blob) return;
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be restricted in headless contexts
    }
  };

  const handleDownloadSVG = () => {
    const svgText = exportSceneToSVG(elements, {
      withBackground,
      backgroundColor: effectiveBg,
      theme: exportDark ? 'dark' : 'light',
    });
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `excalidraw-studio-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="excalidraw-island w-full max-w-2xl rounded-2xl p-6 text-[var(--text-primary)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="export-modal-title" className="text-base font-bold">
            Export image
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-5">
          <div
            className="rounded-xl border border-[var(--divider)] h-64 flex items-center justify-center overflow-hidden p-4"
            style={{
              backgroundImage: !withBackground
                ? 'linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)'
                : undefined,
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
              backgroundColor: withBackground ? effectiveBg : undefined,
            }}
          >
            {activeCount === 0 || !previewUrl ? (
              <span className="text-xs text-[var(--text-secondary)]">
                Canvas is empty — draw something first
              </span>
            ) : (
              <img
                src={previewUrl}
                alt="Export preview"
                className="max-w-full max-h-full object-contain rounded"
              />
            )}
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between cursor-pointer">
                <span>Background</span>
                <input
                  type="checkbox"
                  checked={withBackground}
                  onChange={(e) => setWithBackground(e.target.checked)}
                  className="w-4 h-4 accent-[var(--brand-primary)]"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span>Dark mode</span>
                <input
                  type="checkbox"
                  checked={exportDark}
                  onChange={(e) => setExportDark(e.target.checked)}
                  className="w-4 h-4 accent-[var(--brand-primary)]"
                />
              </label>

              <div>
                <div className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Scale
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={`h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                        scale === s
                          ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                          : 'bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={activeCount === 0}
                onClick={handleDownloadPNG}
                className="h-9 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                PNG
              </button>
              <button
                type="button"
                disabled={activeCount === 0}
                onClick={handleDownloadSVG}
                className="h-9 rounded-xl bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                SVG
              </button>
              <button
                type="button"
                disabled={activeCount === 0}
                onClick={handleCopyPNG}
                className="h-9 rounded-xl border border-[var(--divider)] hover:bg-[var(--surface-hover)] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied PNG
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy to clipboard
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
