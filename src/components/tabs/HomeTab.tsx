import React, {useEffect, useState} from 'react';
import {BellRing, CalendarPlus, History, Package, Sprout, X} from 'lucide-react';
import {getBackupReminderStatus} from '../../db/storage';
import type {MainTab} from '../../types/navigation';
import {PWAInstallButton} from '../PWAInstallButton';

interface HomeTabProps {
  username: string;
  onNavigate: (tab: MainTab) => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({username, onNavigate}) => {
  const [showBackupReminder, setShowBackupReminder] = useState(false);
  const [daysElapsed, setDaysElapsed] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    getBackupReminderStatus()
      .then((status) => {
        if (active) {
          setShowBackupReminder(status.shouldRemind);
          setDaysElapsed(status.daysSinceLastBackup);
        }
      })
      .catch(() => {
        // Ignore non-fatal reminder check errors
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {showBackupReminder && (
        <section
          role="region"
          aria-label="Backup reminder"
          data-testid="backup-reminder-banner"
          className="rounded-2xl border-2 border-[#C9A227] bg-[#FFFFFF] p-5 shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5C0A1E] text-[#E8D5A3]">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#5C0A1E]">
                  Backup le lo
                </h2>
                <p className="mt-1 text-sm text-[#2B2118]/85">
                  {daysElapsed !== null
                    ? `Your last backup was ${daysElapsed} days ago. Export a backup file in Settings so all products, basal doses, template, and history stay safe.`
                    : 'Your last backup was 7 or more days ago. Export a backup file in Settings to keep your data safe.'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('settings')}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#0B3D2E] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FFF8EC] hover:bg-[#0B3D2E]/90 transition-colors"
                  >
                    Export Backup in Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBackupReminder(false)}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#E8D5A3] bg-[#FFF8EC] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#2B2118] hover:border-[#5C0A1E]/40"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowBackupReminder(false)}
              aria-label="Close backup reminder"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5C0A1E]/70 hover:bg-[#FFF8EC]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-6 shadow-sm">
        <p className="text-xs font-semibold tracking-wide text-[#0B3D2E]">
          Pomegranate Advisory Workspace
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-bold text-[#5C0A1E]">
          Welcome, {username}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#2B2118]/80">
          Manage your spray, drip, and basal dose catalog, configure your A4 letterhead template,
          and prepare high-resolution pomegranate schedules ready to share with farmers.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#5C0A1E] px-5 py-2.5 text-sm font-semibold text-[#FFF8EC] transition-colors hover:bg-[#5C0A1E]/90 whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="h-4 w-4 shrink-0" />
            <span>Open Schedule</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C9A227] bg-[#FFF8EC] px-5 py-2.5 text-sm font-semibold text-[#5C0A1E] transition-colors hover:bg-[#E8D5A3]/40 whitespace-nowrap shrink-0"
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>Open Products</span>
          </button>
          <PWAInstallButton compact />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B3D2E] text-[#E8D5A3]">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
                Products &amp; Basal Dose
              </h3>
              <p className="text-xs text-[#2B2118]/70">Smart GM/KG &amp; ML/LTR catalog ready</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#2B2118]/80">
            Powder and liquid formulations with automatic GM/KG and ML/LTR unit formatting, plus a
            dedicated Basal Dose section.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5C0A1E] text-[#E8D5A3]">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
                Shared Schedule History
              </h3>
              <p className="text-xs text-[#2B2118]/70">Image-only sharing archive</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#2B2118]/80">
            Schedules are archived automatically only after they are shared as high-resolution A4
            images.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-6 shadow-sm">
        <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
          A4 Schedule Structure
        </h3>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-[#FFF8EC] p-4">
            <p className="text-sm font-bold text-[#0B3D2E]">Left Column — Spray</p>
            <p className="mt-1 text-sm text-[#2B2118]/80">
              Date-wise 3–4 product combinations calibrated for 200 litre water.
            </p>
          </div>
          <div className="rounded-xl bg-[#FFF8EC] p-4">
            <p className="text-sm font-bold text-[#5C0A1E]">Center — Basal Dose</p>
            <p className="mt-1 text-sm text-[#2B2118]/80">
              Displayed cleanly between Spray and Drip columns whenever basal doses are added.
            </p>
          </div>
          <div className="rounded-xl bg-[#FFF8EC] p-4">
            <p className="text-sm font-bold text-[#0B3D2E]">Right Column — Drip</p>
            <p className="mt-1 text-sm text-[#2B2118]/80">
              Date-wise drip fertigation combinations calibrated per acre.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-6 shadow-sm">
        <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
          Offline Device Storage
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#2B2118]/80">
          All products, basal doses, A4 letterhead templates, and shared schedule history stay
          stored locally on your device in IndexedDB so the app works reliably in orchards without
          internet access.
        </p>
      </section>
    </div>
  );
};
