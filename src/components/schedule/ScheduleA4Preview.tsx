import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Share2,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import {
  addHistoryEntry,
  getScheduleFontPercent,
  getTemplateImage,
  setScheduleFontPercent,
  updateTemplateHeaderTopPercent,
} from '../../db/storage';
import {renderScheduleToA4Canvas} from '../../utils/a4CanvasRenderer';
import {A4_HEIGHT, A4_WIDTH, type A4LayoutPlan} from '../../utils/a4LayoutEngine';
import {normalizeHistoryFarmerName} from '../../utils/historyLogic';
import {
  getScheduleCategoryLabel,
  type ScheduleDraft,
} from '../../utils/scheduleLogic';
import {
  blobToDataUrl,
  buildScheduleImageFilename,
  canvasToPngBlob,
  downloadImageBlob,
  formatByteSize,
  generateThumbnailDataUrl,
  shareScheduleImageFile,
} from '../../utils/shareImage';
import {
  clampHeaderTopPercent,
  clampScheduleFontPercent,
  DEFAULT_HEADER_TOP_PERCENT,
  DEFAULT_SCHEDULE_FONT_PERCENT,
  MAX_HEADER_TOP_PERCENT,
  MAX_SCHEDULE_FONT_PERCENT,
  MIN_HEADER_TOP_PERCENT,
  MIN_SCHEDULE_FONT_PERCENT,
  type TemplateRecord,
} from '../../utils/templateLogic';

interface ScheduleA4PreviewProps {
  draft: ScheduleDraft;
  onBackToEdit: () => void;
}

export const ScheduleA4Preview: React.FC<ScheduleA4PreviewProps> = ({draft, onBackToEdit}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [template, setTemplate] = useState<TemplateRecord | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [topPercent, setTopPercent] = useState<number>(DEFAULT_HEADER_TOP_PERCENT);
  const [fontPercent, setFontPercent] = useState<number>(DEFAULT_SCHEDULE_FONT_PERCENT);
  const [layoutPlan, setLayoutPlan] = useState<A4LayoutPlan | null>(null);
  const [renderError, setRenderError] = useState('');
  const [actionStatus, setActionStatus] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [storedTemplate, storedFont] = await Promise.all([
          getTemplateImage(),
          getScheduleFontPercent(),
        ]);
        if (active) {
          setTemplate(storedTemplate);
          if (storedTemplate) {
            setTopPercent(
              clampHeaderTopPercent(storedTemplate.headerTopPercent ?? DEFAULT_HEADER_TOP_PERCENT)
            );
          }
          setFontPercent(clampScheduleFontPercent(storedFont));
        }
      } catch {
        if (active) {
          setRenderError('Unable to read saved schedule settings.');
        }
      } finally {
        if (active) {
          setLoadingSettings(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loadingSettings) return;
    let cancelled = false;
    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        setRenderError('');
        const plan = await renderScheduleToA4Canvas(
          canvas,
          draft,
          template,
          topPercent,
          fontPercent
        );
        if (!cancelled) {
          setLayoutPlan(plan);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : 'Could not render A4 schedule preview.'
          );
        }
      }
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [draft, template, topPercent, fontPercent, loadingSettings]);

  const handleSliderChange = async (value: number) => {
    const clamped = clampHeaderTopPercent(value);
    setTopPercent(clamped);
    if (template) {
      try {
        const updated = await updateTemplateHeaderTopPercent(clamped);
        if (updated) {
          setTemplate(updated);
        }
      } catch {
        // Keep preview responsive
      }
    }
  };

  const handleFontSliderChange = async (value: number) => {
    const clamped = clampScheduleFontPercent(value);
    setFontPercent(clamped);
    try {
      await setScheduleFontPercent(clamped);
    } catch {
      // Keep preview responsive
    }
  };

  const canExport = Boolean(layoutPlan && layoutPlan.fitsWithinPage && !isExporting);

  const exportPngFile = async (): Promise<{
    file: File;
    blob: Blob;
    canvas: HTMLCanvasElement;
  } | null> => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setRenderError('A4 preview is not ready yet.');
      return null;
    }
    // Uses the exact live A4 canvas rendered at selected fontPercent (zero resizing/shrinking)
    const blob = await canvasToPngBlob(canvas);
    const filename = buildScheduleImageFilename(draft.farmerName);
    const file = new File([blob], filename, {type: 'image/png'});
    return {file, blob, canvas};
  };

  const archiveToHistory = async (
    blob: Blob,
    canvas: HTMLCanvasElement,
    fileName: string,
    actionType: 'shared' | 'downloaded'
  ) => {
    const [imageDataUrl, thumbnailDataUrl] = await Promise.all([
      blobToDataUrl(blob),
      Promise.resolve(generateThumbnailDataUrl(canvas)),
    ]);
    await addHistoryEntry({
      farmerName: normalizeHistoryFarmerName(draft.farmerName),
      sharedAt: Date.now(),
      actionType,
      fileName,
      imageDataUrl,
      thumbnailDataUrl,
      imageWidth: A4_WIDTH,
      imageHeight: A4_HEIGHT,
      dateCount: draft.dates.length,
    });
  };

  const handleShareImage = async () => {
    if (!canExport) return;
    setRenderError('');
    setActionStatus('');
    setIsExporting(true);
    try {
      const result = await exportPngFile();
      if (!result) return;
      const sizeLabel = formatByteSize(result.blob.size);
      const {outcome} = await shareScheduleImageFile(result.file);
      if (outcome === 'shared') {
        await archiveToHistory(result.blob, result.canvas, result.file.name, 'shared');
        setActionStatus(
          `Shared A4 schedule image (${A4_WIDTH} × ${A4_HEIGHT} px · ${sizeLabel}) and saved to History.`
        );
      } else if (outcome === 'downloaded-fallback') {
        await archiveToHistory(result.blob, result.canvas, result.file.name, 'shared');
        setActionStatus(
          `Direct share sheet is unavailable on this browser. Downloaded A4 image (${A4_WIDTH} × ${A4_HEIGHT} px · ${sizeLabel}) and saved to History.`
        );
      }
    } catch (err) {
      setRenderError(
        err instanceof Error ? err.message : 'Could not share the A4 schedule image.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!canExport) return;
    setRenderError('');
    setActionStatus('');
    setIsExporting(true);
    try {
      const result = await exportPngFile();
      if (!result) return;
      downloadImageBlob(result.blob, result.file.name);
      await archiveToHistory(result.blob, result.canvas, result.file.name, 'downloaded');
      setActionStatus(
        `Downloaded high-resolution A4 image (${A4_WIDTH} × ${A4_HEIGHT} px · ${formatByteSize(result.blob.size)}) and saved to History.`
      );
    } catch (err) {
      setRenderError(
        err instanceof Error ? err.message : 'Could not download the A4 schedule image.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const isOverflowing = Boolean(layoutPlan && !layoutPlan.fitsWithinPage);

  return (
    <div className="space-y-4">
      {/* Controls & Calibration Header */}
      <section className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToEdit}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8D5A3] bg-[#FFF8EC] px-4 py-2 text-sm font-semibold text-[#5C0A1E] hover:border-[#5C0A1E]/50"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>Back to Edit</span>
          </button>

          <div className="text-right">
            <h2 className="font-display text-lg font-bold text-[#5C0A1E]">A4 Schedule Preview</h2>
            <p className="text-xs text-[#2B2118]/75">
              Exact A4 portrait ({A4_WIDTH} × {A4_HEIGHT} px · 300 DPI)
            </p>
          </div>
        </div>

        {/* Share & Download Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleShareImage()}
            disabled={!canExport}
            className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-[#0B3D2E] px-5 py-2.5 text-sm font-semibold text-[#FFF8EC] shadow-sm transition-colors hover:bg-[#0B3D2E]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            <Share2 className="h-4 w-4 shrink-0" />
            <span>{isExporting ? 'Preparing Image...' : 'Share Image'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadImage()}
            disabled={!canExport}
            className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-[#5C0A1E] px-5 py-2.5 text-sm font-semibold text-[#FFF8EC] shadow-sm transition-colors hover:bg-[#5C0A1E]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Download Image</span>
          </button>
        </div>

        {isOverflowing && (
          <div
            role="alert"
            data-testid="a4-overflow-warning"
            className="mt-4 flex items-start gap-2.5 rounded-xl border-2 border-[#5C0A1E] bg-[#5C0A1E]/10 px-4 py-3 text-sm font-bold text-[#5C0A1E]"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              Font bada hai, content A4 se bahar ja raha hai. Font kam karo ya dates kam karo.
            </span>
          </div>
        )}

        {actionStatus && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#0B3D2E]/25 bg-[#0B3D2E]/10 px-4 py-3 text-sm text-[#0B3D2E]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionStatus}</span>
          </div>
        )}

        {!loadingSettings && !template && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#C9A227]/60 bg-[#FFF8EC] px-4 py-3 text-sm text-[#5C0A1E]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              No A4 template uploaded in Settings yet. Showing a plain A4 page; upload your clinic
              letterhead in Settings to use your template.
            </span>
          </div>
        )}

        {renderError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#5C0A1E]/25 bg-[#5C0A1E]/10 px-4 py-3 text-sm text-[#5C0A1E]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{renderError}</span>
          </div>
        )}

        {/* Sliders: Schedule Font Size (live A4 only) + Top Template Start Position */}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="preview-font-slider"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#5C0A1E]"
              >
                <Type className="h-4 w-4 shrink-0 text-[#0B3D2E]" />
                <span>Schedule Font Size</span>
              </label>
              <span
                data-testid="preview-font-percent-value"
                className="text-sm font-bold tabular-nums text-[#0B3D2E]"
              >
                {fontPercent}%
              </span>
            </div>
            <input
              id="preview-font-slider"
              type="range"
              min={MIN_SCHEDULE_FONT_PERCENT}
              max={MAX_SCHEDULE_FONT_PERCENT}
              step={5}
              value={fontPercent}
              onChange={(e) => void handleFontSliderChange(Number(e.target.value))}
              className="mt-2.5 w-full accent-[#5C0A1E] cursor-pointer"
            />
            <p className="mt-1 text-xs text-[#2B2118]/75">
              Applies only to A4 schedule preview &amp; shared image (80%–200%, default 130%).
            </p>
          </div>

          <div className="rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="preview-start-slider"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#5C0A1E]"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#0B3D2E]" />
                <span>Schedule Start Position</span>
              </label>
              <span className="text-sm font-bold tabular-nums text-[#0B3D2E]">
                {topPercent}% from top
              </span>
            </div>
            <input
              id="preview-start-slider"
              type="range"
              min={MIN_HEADER_TOP_PERCENT}
              max={MAX_HEADER_TOP_PERCENT}
              step={1}
              value={topPercent}
              onChange={(e) => void handleSliderChange(Number(e.target.value))}
              className="mt-2.5 w-full accent-[#5C0A1E] cursor-pointer"
            />
            <p className="mt-1 text-xs text-[#2B2118]/75">
              Sets how far down the A4 page schedule writing begins below top template area.
            </p>
          </div>
        </div>

        {layoutPlan && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#2B2118]/75">
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                layoutPlan.fitsWithinPage ? 'text-[#0B3D2E]' : 'text-[#5C0A1E]'
              }`}
            >
              {layoutPlan.fitsWithinPage ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {layoutPlan.fitsWithinPage
                  ? 'All content fits cleanly inside A4 page bounds.'
                  : 'Content exceeds A4 page height — reduce font size or remove dates.'}
              </span>
            </span>
            <span className="tabular-nums">
              {A4_WIDTH} × {A4_HEIGHT} px · Font: {layoutPlan.fontPercent}% · Row:{' '}
              {layoutPlan.rowFontSize}px · Layout:{' '}
              {layoutPlan.selectedCategory
                ? `${getScheduleCategoryLabel(layoutPlan.selectedCategory)} Only`
                : layoutPlan.hasBasal
                  ? 'Spray · Basal · Drip'
                  : 'Spray · Drip (Full Width)'}
            </span>
          </div>
        )}
      </section>

      {/* Exact 210:297 A4 Portrait Canvas Container */}
      <section aria-label="A4 portrait schedule sheet" className="flex justify-center">
        <div
          data-testid="a4-preview-frame"
          data-fits-page={layoutPlan ? String(layoutPlan.fitsWithinPage) : 'pending'}
          data-font-percent={layoutPlan ? String(layoutPlan.fontPercent) : String(fontPercent)}
          data-row-font-size={layoutPlan ? String(layoutPlan.rowFontSize) : 'pending'}
          data-farmer-font-size={layoutPlan ? String(layoutPlan.farmerFontSize) : 'pending'}
          data-scale={layoutPlan ? String(layoutPlan.scale) : 'pending'}
          data-selected-category={layoutPlan?.selectedCategory ?? 'none'}
          data-has-basal={layoutPlan ? String(layoutPlan.hasBasal) : 'pending'}
          data-used-bottom-y={layoutPlan ? String(layoutPlan.usedBottomY) : 'pending'}
          data-max-bottom-y={layoutPlan ? String(layoutPlan.maxBottomY) : 'pending'}
          data-start-y={layoutPlan ? String(layoutPlan.startY) : 'pending'}
          className="w-full max-w-[780px] aspect-[210/297] overflow-hidden rounded-xl border-2 border-[#C9A227]/75 bg-[#FFFFFF] shadow-md"
        >
          <canvas
            ref={canvasRef}
            aria-label="Rendered A4 pomegranate schedule preview"
            className="block h-full w-full"
          />
        </div>
      </section>
    </div>
  );
};
