export const TEMPLATE_KEY = 'active_a4_template' as const;
export const MAX_TEMPLATE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MIN_HEADER_TOP_PERCENT = 8;
export const MAX_HEADER_TOP_PERCENT = 55;
export const DEFAULT_HEADER_TOP_PERCENT = 22;
export const MIN_SCHEDULE_FONT_PERCENT = 80;
export const MAX_SCHEDULE_FONT_PERCENT = 200;
export const DEFAULT_SCHEDULE_FONT_PERCENT = 130;

export interface TemplateRecord {
  id: typeof TEMPLATE_KEY;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  headerTopPercent: number;
  updatedAt: number;
}

export interface SliderLockSettings {
  fontPercent: number;
  fontLocked: boolean;
  startPositionPercent: number;
  startPositionLocked: boolean;
}

export const DEFAULT_SLIDER_LOCK_SETTINGS: SliderLockSettings = {
  fontPercent: DEFAULT_SCHEDULE_FONT_PERCENT,
  fontLocked: false,
  startPositionPercent: DEFAULT_HEADER_TOP_PERCENT,
  startPositionLocked: false,
};

export function normalizeSliderLockSettings(
  raw?: Partial<SliderLockSettings> | null,
  fallbackStartPercent?: number
): SliderLockSettings {
  return {
    fontPercent: clampScheduleFontPercent(
      typeof raw?.fontPercent === 'number' ? raw.fontPercent : DEFAULT_SCHEDULE_FONT_PERCENT
    ),
    fontLocked: Boolean(raw?.fontLocked),
    startPositionPercent: clampHeaderTopPercent(
      typeof raw?.startPositionPercent === 'number'
        ? raw.startPositionPercent
        : fallbackStartPercent ?? DEFAULT_HEADER_TOP_PERCENT
    ),
    startPositionLocked: Boolean(raw?.startPositionLocked),
  };
}

export function clampHeaderTopPercent(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_HEADER_TOP_PERCENT;
  return Math.min(MAX_HEADER_TOP_PERCENT, Math.max(MIN_HEADER_TOP_PERCENT, Math.round(value)));
}

export function clampScheduleFontPercent(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SCHEDULE_FONT_PERCENT;
  return Math.min(
    MAX_SCHEDULE_FONT_PERCENT,
    Math.max(MIN_SCHEDULE_FONT_PERCENT, Math.round(value))
  );
}

export function canUploadNewTemplate(current: TemplateRecord | null): boolean {
  return current === null;
}

export function validateTemplateFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!file.type || !file.type.startsWith('image/')) {
    return 'Please select a valid image file (PNG, JPG, or WebP) for the A4 template.';
  }
  if (file.size <= 0) {
    return 'The selected image file is empty.';
  }
  if (file.size > MAX_TEMPLATE_BYTES) {
    return 'Template image must be 15 MB or smaller.';
  }
  return null;
}
