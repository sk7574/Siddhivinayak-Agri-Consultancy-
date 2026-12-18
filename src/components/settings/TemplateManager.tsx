import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  ImagePlus,
  Lock,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  getScheduleSliderSettings,
  getTemplateImage,
  removeTemplateImage,
  saveStartPositionSliderState,
  saveTemplateImage,
  updateTemplateHeaderTopPercent,
} from '../../db/storage';
import {
  canUploadNewTemplate,
  clampHeaderTopPercent,
  DEFAULT_HEADER_TOP_PERCENT,
  MAX_HEADER_TOP_PERCENT,
  MIN_HEADER_TOP_PERCENT,
  TEMPLATE_KEY,
  validateTemplateFileMeta,
  type TemplateRecord,
} from '../../utils/templateLogic';
import {
  SETTINGS_SAVE_TOAST,
  showErrorToast,
  showSuccessToast,
} from '../../utils/toast';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageDimensions(dataUrl: string): Promise<{width: number; height: number}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        reject(new Error('The selected image could not be decoded.'));
        return;
      }
      resolve({width: img.naturalWidth, height: img.naturalHeight});
    };
    img.onerror = () => reject(new Error('The selected file is not a readable image.'));
    img.src = dataUrl;
  });
}

export const TemplateManager: React.FC = () => {
  const [template, setTemplate] = useState<TemplateRecord | null>(null);
  const [startPercent, setStartPercent] = useState<number>(DEFAULT_HEADER_TOP_PERCENT);
  const [startLocked, setStartLocked] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const loadTemplate = async () => {
      try {
        const [stored, settings] = await Promise.all([
          getTemplateImage(),
          getScheduleSliderSettings(),
        ]);
        if (active) {
          setTemplate(stored);
          setStartPercent(clampHeaderTopPercent(settings.startPositionPercent));
          setStartLocked(settings.startPositionLocked);
        }
      } catch {
        if (active) {
          setError('Unable to load saved template from device storage.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void loadTemplate();
    return () => {
      active = false;
    };
  }, []);

  const canUpload = !loading && canUploadNewTemplate(template);

  const handleUploadClick = () => {
    setError('');
    setStatusMessage('');
    if (!canUploadNewTemplate(template)) {
      setError('Remove the current template first before uploading a new image.');
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setStatusMessage('');

    if (!canUploadNewTemplate(template)) {
      const message = 'Remove the current template first before uploading a new image.';
      setError(message);
      showErrorToast(message);
      return;
    }

    const metaError = validateTemplateFileMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (metaError) {
      setError(metaError);
      showErrorToast(metaError);
      return;
    }

    setIsSaving(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const {width, height} = await loadImageDimensions(dataUrl);
      const record: TemplateRecord = {
        id: TEMPLATE_KEY,
        fileName: file.name,
        mimeType: file.type,
        dataUrl,
        width,
        height,
        headerTopPercent: clampHeaderTopPercent(startPercent),
        updatedAt: Date.now(),
      };
      const saved = await saveTemplateImage(record);
      setTemplate(saved);
      setStatusMessage('A4 template saved. It will be used for every schedule.');
      showSuccessToast(SETTINGS_SAVE_TOAST);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to save template image on this device.';
      setError(message);
      showErrorToast(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!template || isRemoving) return;
    setError('');
    setStatusMessage('');
    setIsRemoving(true);
    try {
      await removeTemplateImage();
      setTemplate(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setStatusMessage('Template removed. You can now upload a new A4 image.');
      showSuccessToast(SETTINGS_SAVE_TOAST);
    } catch {
      const message = 'Unable to remove template image. Please try again.';
      setError(message);
      showErrorToast(message);
    } finally {
      setIsRemoving(false);
    }
  };

  const handleHeaderTopChange = async (rawVal: number) => {
    if (startLocked) return;
    const clamped = clampHeaderTopPercent(rawVal);
    setStartPercent(clamped);
    setTemplate((prev) => (prev ? {...prev, headerTopPercent: clamped} : prev));
    try {
      const updated = await updateTemplateHeaderTopPercent(clamped);
      if (updated) {
        setTemplate(updated);
      }
      showSuccessToast(SETTINGS_SAVE_TOAST);
    } catch {
      const message = 'Unable to save start position setting.';
      setError(message);
      showErrorToast(message);
    }
  };

  const handleToggleStartLock = async () => {
    if (loading) return;
    const nextLocked = !startLocked;
    const clamped = clampHeaderTopPercent(startPercent);
    setStartLocked(nextLocked);
    try {
      const saved = await saveStartPositionSliderState(clamped, nextLocked);
      setStartPercent(saved.startPositionPercent);
      setStartLocked(saved.startPositionLocked);
      if (saved.template) {
        setTemplate(saved.template);
      }
      showSuccessToast(SETTINGS_SAVE_TOAST);
    } catch {
      const message = 'Unable to save start position lock setting.';
      setError(message);
      showErrorToast(message);
    }
  };

  return (
    <section
      aria-labelledby="template-heading"
      className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5C0A1E] text-[#E8D5A3]">
          <FileImage className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 id="template-heading" className="font-display text-xl font-bold text-[#5C0A1E]">
            A4 Letterhead Template
          </h2>
          <p className="text-sm text-[#2B2118]/75">
            Upload one A4 image used across all farmer spray schedules.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#5C0A1E]/25 bg-[#5C0A1E]/10 px-4 py-3 text-sm text-[#5C0A1E]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#0B3D2E]/25 bg-[#0B3D2E]/10 px-4 py-3 text-sm text-[#0B3D2E]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_260px] md:items-start">
        <div className="min-w-0 space-y-4">
          <p className="text-sm leading-relaxed text-[#2B2118]/80">
            Only one template image can stay active at a time. To replace it, remove the current
            template first and then upload a new image.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            disabled={!canUpload || isSaving}
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Select A4 template image"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleUploadClick}
              disabled={!canUpload || isSaving}
              aria-disabled={!canUpload || isSaving}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0B3D2E] px-5 py-2.5 text-sm font-semibold text-[#FFF8EC] shadow-sm transition-colors hover:bg-[#0B3D2E]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>{isSaving ? 'Saving Template...' : 'Upload A4 Template'}</span>
            </button>

            {template && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={isRemoving}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#5C0A1E]/40 bg-[#FFF8EC] px-4 py-2.5 text-sm font-semibold text-[#5C0A1E] transition-colors hover:bg-[#5C0A1E] hover:text-[#FFF8EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>{isRemoving ? 'Removing...' : 'Remove Template'}</span>
              </button>
            )}
          </div>

          {!loading && template && (
            <div className="border-t border-[#E8D5A3]/70 pt-3 text-sm text-[#2B2118]/85 space-y-1">
              <p className="font-semibold text-[#5C0A1E]">
                Upload is locked while a template is active.
              </p>
              <p className="break-all text-xs text-[#2B2118]/75">
                File: <span className="font-medium text-[#2B2118]">{template.fileName}</span> ·{' '}
                <span className="tabular-nums">
                  {template.width} × {template.height} px
                </span>
              </p>
            </div>
          )}

          {!loading && !template && (
            <p className="text-xs text-[#2B2118]/65">
              Recommended: A4 portrait letterhead image (PNG or JPG, up to 15 MB).
            </p>
          )}

          {!loading && (
            <div className="rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/70 p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="template-start-slider"
                  className="text-xs font-bold text-[#5C0A1E]"
                >
                  Schedule Writing Start Position
                </label>
                <span
                  data-testid="settings-start-percent-value"
                  className="text-xs font-bold tabular-nums text-[#0B3D2E]"
                >
                  {clampHeaderTopPercent(startPercent)}% from top
                </span>
              </div>

              <div className="mt-2 flex items-center gap-3">
                <input
                  id="template-start-slider"
                  type="range"
                  min={MIN_HEADER_TOP_PERCENT}
                  max={MAX_HEADER_TOP_PERCENT}
                  step={1}
                  value={clampHeaderTopPercent(startPercent)}
                  disabled={loading || startLocked}
                  onChange={(e) => void handleHeaderTopChange(Number(e.target.value))}
                  className="min-w-0 flex-1 accent-[#5C0A1E] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                />

                <button
                  type="button"
                  data-testid="settings-start-lock-button"
                  disabled={loading}
                  aria-pressed={startLocked}
                  aria-label={
                    startLocked
                      ? 'Unlock schedule start position slider'
                      : 'Lock schedule start position slider'
                  }
                  onClick={() => void handleToggleStartLock()}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 ${
                    startLocked
                      ? 'border-[#5C0A1E] bg-[#5C0A1E] text-[#FFF8EC] hover:bg-[#5C0A1E]/90'
                      : 'border-[#0B3D2E]/40 bg-[#FFFFFF] text-[#0B3D2E] hover:bg-[#0B3D2E] hover:text-[#FFF8EC]'
                  }`}
                >
                  {startLocked ? (
                    <>
                      <Unlock className="h-3.5 w-3.5 shrink-0" />
                      <span>Unlock</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>Lock</span>
                    </>
                  )}
                </button>
              </div>

              <p className="mt-1 text-[11px] text-[#2B2118]/70">
                Set once so schedule text begins cleanly below your top letterhead area.
              </p>
            </div>
          )}
        </div>

        <div className="mx-auto w-full max-w-[260px]">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5C0A1E]/80">
            A4 Template Preview
          </p>
          <div className="relative aspect-[210/297] w-full overflow-hidden rounded-xl border border-[#C9A227]/65 bg-[#FFF8EC] shadow-inner">
            {loading ? (
              <div className="flex h-full items-center justify-center p-4 text-center text-sm text-[#2B2118]/60">
                Loading saved template...
              </div>
            ) : template ? (
              <>
                <img
                  src={template.dataUrl}
                  alt="Current A4 schedule template preview"
                  className="h-full w-full bg-[#FFFFFF] object-contain"
                />
                <div
                  aria-hidden="true"
                  style={{
                    top: `${clampHeaderTopPercent(startPercent)}%`,
                  }}
                  className="pointer-events-none absolute left-0 right-0 border-t-2 border-dashed border-[#0B3D2E]"
                >
                  <span className="inline-block bg-[#0B3D2E] px-1.5 py-0.5 text-[9px] font-semibold text-[#FFF8EC]">
                    Schedule starts below
                  </span>
                </div>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-5 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8D5A3] bg-[#FFFFFF] text-[#5C0A1E]/65">
                  <ImagePlus className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#5C0A1E]">No template uploaded</p>
                <p className="mt-1 text-xs leading-relaxed text-[#2B2118]/65">
                  Upload an A4 letterhead image to preview it here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
