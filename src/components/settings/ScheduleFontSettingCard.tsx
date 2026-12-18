import React, {useEffect, useState} from 'react';
import {Lock, RotateCcw, Type, Unlock} from 'lucide-react';
import {
  getScheduleSliderSettings,
  saveFontSliderState,
  setScheduleFontPercent,
} from '../../db/storage';
import {
  clampScheduleFontPercent,
  DEFAULT_SCHEDULE_FONT_PERCENT,
  MAX_SCHEDULE_FONT_PERCENT,
  MIN_SCHEDULE_FONT_PERCENT,
} from '../../utils/templateLogic';
import {
  SETTINGS_SAVE_TOAST,
  showErrorToast,
  showSuccessToast,
} from '../../utils/toast';

export const ScheduleFontSettingCard: React.FC = () => {
  const [fontPercent, setFontPercent] = useState<number>(DEFAULT_SCHEDULE_FONT_PERCENT);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getScheduleSliderSettings()
      .then((settings) => {
        if (active) {
          setFontPercent(clampScheduleFontPercent(settings.fontPercent));
          setIsLocked(settings.fontLocked);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = async (rawValue: number) => {
    if (isLocked) return;
    const clamped = clampScheduleFontPercent(rawValue);
    setFontPercent(clamped);
    try {
      await setScheduleFontPercent(clamped);
      showSuccessToast(SETTINGS_SAVE_TOAST);
    } catch {
      showErrorToast('Unable to save font size setting.');
    }
  };

  const handleToggleLock = async () => {
    if (loading) return;
    const nextLocked = !isLocked;
    const clamped = clampScheduleFontPercent(fontPercent);
    setIsLocked(nextLocked);
    try {
      const saved = await saveFontSliderState(clamped, nextLocked);
      setFontPercent(saved.fontPercent);
      setIsLocked(saved.fontLocked);
      showSuccessToast(SETTINGS_SAVE_TOAST);
    } catch {
      showErrorToast('Unable to save font lock setting.');
    }
  };

  return (
    <section
      aria-labelledby="schedule-font-heading"
      className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B3D2E] text-[#E8D5A3]">
            <Type className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 id="schedule-font-heading" className="font-display text-xl font-bold text-[#5C0A1E]">
              Schedule Font Size
            </h2>
            <p className="text-xs sm:text-sm text-[#2B2118]/75">
              Applies only to A4 schedule preview &amp; shared/downloaded images.
            </p>
          </div>
        </div>

        <span
          data-testid="settings-font-percent-value"
          className="shrink-0 text-lg font-bold tabular-nums text-[#0B3D2E]"
        >
          {loading ? `${DEFAULT_SCHEDULE_FONT_PERCENT}%` : `${fontPercent}%`}
        </span>
      </div>

      <div className="mt-4 rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/70 p-4">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5C0A1E]">
          <label htmlFor="settings-schedule-font-slider">
            A4 Schedule Text Scale ({MIN_SCHEDULE_FONT_PERCENT}% – {MAX_SCHEDULE_FONT_PERCENT}%)
          </label>
          {fontPercent !== DEFAULT_SCHEDULE_FONT_PERCENT && (
            <button
              type="button"
              disabled={loading || isLocked}
              onClick={() => void handleChange(DEFAULT_SCHEDULE_FONT_PERCENT)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E8D5A3] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#5C0A1E] hover:border-[#5C0A1E]/40 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              <span>Reset ({DEFAULT_SCHEDULE_FONT_PERCENT}%)</span>
            </button>
          )}
        </div>

        <div className="mt-2.5 flex items-center gap-3">
          <input
            id="settings-schedule-font-slider"
            type="range"
            min={MIN_SCHEDULE_FONT_PERCENT}
            max={MAX_SCHEDULE_FONT_PERCENT}
            step={5}
            value={fontPercent}
            disabled={loading || isLocked}
            onChange={(e) => void handleChange(Number(e.target.value))}
            className="min-w-0 flex-1 accent-[#5C0A1E] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          />

          <button
            type="button"
            data-testid="settings-font-lock-button"
            disabled={loading}
            aria-pressed={isLocked}
            aria-label={isLocked ? 'Unlock font size slider' : 'Lock font size slider'}
            onClick={() => void handleToggleLock()}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 ${
              isLocked
                ? 'border-[#5C0A1E] bg-[#5C0A1E] text-[#FFF8EC] hover:bg-[#5C0A1E]/90'
                : 'border-[#0B3D2E]/40 bg-[#FFFFFF] text-[#0B3D2E] hover:bg-[#0B3D2E] hover:text-[#FFF8EC]'
            }`}
          >
            {isLocked ? (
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

        <div className="mt-1 flex justify-between text-[11px] font-medium tabular-nums text-[#2B2118]/65">
          <span>{MIN_SCHEDULE_FONT_PERCENT}%</span>
          <span>Default {DEFAULT_SCHEDULE_FONT_PERCENT}%</span>
          <span>{MAX_SCHEDULE_FONT_PERCENT}%</span>
        </div>

        <p className="mt-2 text-xs text-[#2B2118]/75">
          Saved permanently on this device. Home, Products, Schedule form, History, and Settings
          screens stay unchanged.
        </p>
      </div>
    </section>
  );
};
