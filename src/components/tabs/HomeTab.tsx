import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  DATA_UPDATED_EVENT,
  getAllBasalDoses,
  getAllHistory,
  getAllProducts,
} from '../../db/storage';
import type {MainTab} from '../../types/navigation';
import type {HistoryRecord} from '../../utils/historyLogic';
import {
  computeHomeDashboardStats,
  formatRelativeUpcomingDay,
  formatWelcomeDate,
} from '../../utils/homeDashboardLogic';
import type {ProductRecord} from '../../utils/productLogic';
import {CategoryDonutChart, Last7DaysBarChart} from '../home/RoyalCharts';

interface HomeTabProps {
  username: string;
  onNavigate: (tab: MainTab) => void;
}

export const HomeTab: React.FC<HomeTabProps> = () => {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [basalDoses, setBasalDoses] = useState<ProductRecord[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loadError, setLoadError] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const [loadedProducts, loadedBasalDoses, loadedHistory] = await Promise.all([
        getAllProducts(),
        getAllBasalDoses(),
        getAllHistory(),
      ]);
      setProducts(loadedProducts);
      setBasalDoses(loadedBasalDoses);
      setHistory(loadedHistory);
      setNowMs(Date.now());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    void loadDashboardData();

    const handleDataUpdated = () => {
      void loadDashboardData();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadDashboardData();
      }
    };

    window.addEventListener(DATA_UPDATED_EVENT, handleDataUpdated);
    window.addEventListener('focus', handleDataUpdated);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener(DATA_UPDATED_EVENT, handleDataUpdated);
      window.removeEventListener('focus', handleDataUpdated);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadDashboardData]);

  const stats = useMemo(
    () => computeHomeDashboardStats(products, basalDoses, history, nowMs),
    [products, basalDoses, history, nowMs]
  );

  const welcomeDateLabel = useMemo(() => formatWelcomeDate(nowMs), [nowMs]);

  return (
    <div className="space-y-4">
      {/* Royal Welcome Banner */}
      <section
        aria-label="Welcome banner"
        data-testid="home-welcome-banner"
        className="rounded-2xl border-2 border-[#C9A227] bg-[#5C0A1E] px-5 py-5 sm:px-7 sm:py-6 text-[#FFF8EC] shadow-sm"
      >
        <p
          data-testid="home-welcome-date"
          className="text-xs sm:text-sm font-semibold tracking-wide text-[#E8D5A3]"
        >
          {welcomeDateLabel}
        </p>
        <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold leading-tight text-[#FFF8EC] text-balance">
          Welcome to Siddhivinayak Agri Consultancy
        </h2>
        <div
          aria-hidden="true"
          className="mt-3.5 h-0.5 w-20 bg-[#C9A227]"
        />
      </section>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-[#5C0A1E]/30 bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#5C0A1E]"
        >
          Unable to read local database records. Displaying zero values.
        </div>
      )}

      {/* Product Catalog KPI Cards */}
      <section aria-label="Product statistics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-[#2B2118]/70">Total Products</p>
          <p
            data-testid="stat-total-products"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#5C0A1E]"
          >
            {stats.totalProducts}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-[#2B2118]/70">Spray Products</p>
          <p
            data-testid="stat-spray-products"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#5C0A1E]"
          >
            {stats.sprayProductsCount}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-[#2B2118]/70">Drip Products</p>
          <p
            data-testid="stat-drip-products"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#0B3D2E]"
          >
            {stats.dripProductsCount}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-[#2B2118]/70">Basal Dose</p>
          <p
            data-testid="stat-basal-products"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#7A5C08]"
          >
            {stats.basalProductsCount}
          </p>
        </div>
      </section>

      {/* Schedules & Farmers KPI Cards */}
      <section aria-label="Schedule and farmer statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-[#2B2118]/70">Total Schedules Shared</p>
          <p
            data-testid="stat-total-schedules"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#5C0A1E]"
          >
            {stats.totalSchedulesShared}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-[#2B2118]/70">This Month Schedules</p>
          <p
            data-testid="stat-month-schedules"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#0B3D2E]"
          >
            {stats.thisMonthSchedulesCount}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-[#2B2118]/70">Total Farmers</p>
          <p
            data-testid="stat-total-farmers"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#2B2118]"
          >
            {stats.totalFarmersCount}
          </p>
        </div>
      </section>

      {/* Royal Charts Row */}
      <section aria-label="Schedule charts" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6">
          <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-[#E8D5A3]/70 pb-3">
            <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
              Schedule Categories
            </h3>
            <span className="text-xs font-medium text-[#2B2118]/65">
              Spray · Drip · Basal Dose
            </span>
          </div>
          <CategoryDonutChart distribution={stats.categoryDistribution} />
        </div>

        <div className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6">
          <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-[#E8D5A3]/70 pb-3">
            <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
              Last 7 Days Shared
            </h3>
            <span className="text-xs font-medium tabular-nums text-[#2B2118]/65">
              {stats.last7DaysSeries.reduce((sum, p) => sum + p.count, 0)} total
            </span>
          </div>
          <Last7DaysBarChart series={stats.last7DaysSeries} />
        </div>
      </section>

      {/* Recent 5 Schedules & Upcoming Dates */}
      <section aria-label="Recent and upcoming schedules" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div
          data-testid="recent-schedules-card"
          className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-[#E8D5A3]/70 pb-3">
            <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
              Recent 5 Schedules
            </h3>
            <span className="text-xs font-medium tabular-nums text-[#2B2118]/65">
              {stats.recentSchedules.length} shown
            </span>
          </div>

          {stats.recentSchedules.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#2B2118]/60">
              No schedules shared yet
            </p>
          ) : (
            <ul className="divide-y divide-[#E8D5A3]/60">
              {stats.recentSchedules.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#2B2118]">
                      {item.farmerName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#2B2118]/70">
                      {item.categoryLabel}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-[#5C0A1E]">
                    {item.dateLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div
          data-testid="upcoming-dates-card"
          className="rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] p-5 sm:p-6"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-[#E8D5A3]/70 pb-3">
            <h3 className="font-display text-lg font-bold text-[#5C0A1E]">
              Upcoming Schedule Dates
            </h3>
            <span className="text-xs font-medium text-[#2B2118]/65">
              Nearest first
            </span>
          </div>

          {stats.upcomingDates.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#2B2118]/60">
              No upcoming schedule dates
            </p>
          ) : (
            <ul className="divide-y divide-[#E8D5A3]/60">
              {stats.upcomingDates.map((entry) => (
                <li
                  key={entry.key}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#2B2118]">
                      {entry.farmerName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#2B2118]/70">
                      {entry.categoryLabel} · {formatRelativeUpcomingDay(entry.daysUntil)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-[#0B3D2E]">
                    {entry.dateText}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
