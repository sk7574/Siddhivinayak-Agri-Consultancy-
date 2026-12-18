import React, {useEffect, useState} from 'react';
import {RotateCcw, Type} from 'lucide-react';
import {getScheduleFontPercent, setScheduleFontPercent} from '../../db/storage';
import {
  clampScheduleFontPercent,
  DEFAULT_SCHEDULE_FONT_PERCENT,
  MAX_SCHEDULE_FONT_PERCENT,
  MIN_SCHEDULE_FONT_PERCENT,
} from '../../utils/templateLogic';

export const ScheduleFontSettingCard: React.FC = () => {
  const [fontPercent, setFontPercent] = useState<number>(DEFAULT_SCHEDULE_FONT_PERCENT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getScheduleFontPercent()
      .then((saved) => {
        if (active) {
          setFontPercent(clampScheduleFontPercent(saved));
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
    const clamped = clampScheduleFontPercent(rawValue);
    setFontPercent(clamped);
    try {
      await setScheduleFontPercent(clamped);
    } catch {
      // Keep UI responsive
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
              onClick={() => void handleChange(DEFAULT_SCHEDULE_FONT_PERCENT)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E8D5A3] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#5C0A1E] hover:border-[#5C0A1E]/40"
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              <span>Reset ({DEFAULT_SCHEDULE_FONT_PERCENT}%)</span>
            </button>
          )}
        </div>

        <input
          id="settings-schedule-font-slider"
          type="range"
          min={MIN_SCHEDULE_FONT_PERCENT}
          max={MAX_SCHEDULE_FONT_PERCENT}
          step={5}
          value={fontPercent}
          disabled={loading}
          onChange={(e) => void handleChange(Number(e.target.value))}
          className="mt-2.5 w-full accent-[#5C0A1E] cursor-pointer"
        />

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
