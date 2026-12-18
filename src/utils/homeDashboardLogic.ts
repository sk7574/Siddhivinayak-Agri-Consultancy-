import type {HistoryRecord} from './historyLogic';
import type {ProductRecord} from './productLogic';
import type {ScheduleCategory} from './scheduleLogic';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAYS_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export interface CategoryDistribution {
  spray: number;
  drip: number;
  basal: number;
  total: number;
}

export interface DailySharePoint {
  dateKey: string;
  dayLabel: string;
  shortDate: string;
  count: number;
  isToday: boolean;
}

export interface RecentScheduleItem {
  id: string;
  farmerName: string;
  categoryLabel: string;
  dateLabel: string;
  sharedAt: number;
}

export interface UpcomingScheduleDateItem {
  key: string;
  farmerName: string;
  categoryLabel: string;
  dateText: string;
  timestamp: number;
  daysUntil: number;
}

export interface HomeDashboardStats {
  totalProducts: number;
  sprayProductsCount: number;
  dripProductsCount: number;
  basalProductsCount: number;
  totalSchedulesShared: number;
  thisMonthSchedulesCount: number;
  totalFarmersCount: number;
  categoryDistribution: CategoryDistribution;
  last7DaysSeries: DailySharePoint[];
  recentSchedules: RecentScheduleItem[];
  upcomingDates: UpcomingScheduleDateItem[];
}

export function formatWelcomeDate(now: number | Date = new Date()): string {
  const d = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(d.getTime())) return '';
  const weekday = WEEKDAYS_FULL[d.getDay()];
  const day = d.getDate();
  const month = MONTHS_FULL[d.getMonth()];
  const year = d.getFullYear();
  return `${weekday}, ${day} ${month} ${year}`;
}

export function formatShortCalendarDate(timestamp: number): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

function buildValidLocalMidnight(year: number, monthIdx: number, day: number): number | null {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(monthIdx) ||
    !Number.isInteger(day) ||
    monthIdx < 0 ||
    monthIdx > 11 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  const candidate = new Date(year, monthIdx, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== monthIdx ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return candidate.getTime();
}

export function parseScheduleDateToTimestamp(rawDate: string): number | null {
  const trimmed = rawDate.trim();
  if (!trimmed) return null;

  // Format: YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    return buildValidLocalMidnight(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3])
    );
  }

  // Format: DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    return buildValidLocalMidnight(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]) - 1,
      Number(dmyMatch[1])
    );
  }

  // Format: DD MMM YYYY (e.g. 18 Dec 2026) or DD Month YYYY
  const textMatch = /^(\d{1,2})\s+([A-Za-z]+)[,\s]+(\d{4})$/.exec(trimmed);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthToken = textMatch[2].toLowerCase();
    const year = Number(textMatch[3]);
    let monthIdx = MONTHS_SHORT.findIndex((m) => m.toLowerCase() === monthToken);
    if (monthIdx === -1) {
      monthIdx = MONTHS_FULL.findIndex((m) => m.toLowerCase() === monthToken);
    }
    if (monthIdx !== -1) {
      return buildValidLocalMidnight(year, monthIdx, day);
    }
  }

  return null;
}

export function formatCategoryDisplayLabel(category?: ScheduleCategory | null): string {
  if (category === 'spray') return 'Spray';
  if (category === 'drip') return 'Drip';
  if (category === 'basal') return 'Basal Dose';
  return 'Schedule';
}

export function getHistoryRecordCategories(item: HistoryRecord): ScheduleCategory[] {
  const seen = new Set<ScheduleCategory>();

  if (Array.isArray(item.categories)) {
    for (const cat of item.categories) {
      if (cat === 'spray' || cat === 'basal' || cat === 'drip') {
        seen.add(cat);
      }
    }
  }

  if (seen.size === 0 && Array.isArray(item.categoryDates)) {
    for (const entry of item.categoryDates) {
      if (
        entry &&
        (entry.category === 'spray' || entry.category === 'basal' || entry.category === 'drip')
      ) {
        seen.add(entry.category);
      }
    }
  }

  if (seen.size === 0 && (item.category === 'spray' || item.category === 'basal' || item.category === 'drip')) {
    seen.add(item.category);
  }

  return (['spray', 'basal', 'drip'] as const).filter((cat) => seen.has(cat));
}

export function formatHistoryRecordCategoriesLabel(item: HistoryRecord): string {
  const categories = getHistoryRecordCategories(item);
  if (categories.length === 0) {
    return 'Schedule';
  }
  return categories.map((cat) => formatCategoryDisplayLabel(cat)).join(' · ');
}

function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatRelativeUpcomingDay(daysUntil: number): string {
  if (daysUntil <= 0) return 'Today';
  if (daysUntil === 1) return 'Tomorrow';
  return `In ${daysUntil} days`;
}

export function computeHomeDashboardStats(
  products: readonly ProductRecord[],
  basalDoses: readonly ProductRecord[],
  history: readonly HistoryRecord[],
  now: number = Date.now()
): HomeDashboardStats {
  const sprayProductsCount = products.filter((p) => p.category === 'Spray').length;
  const dripProductsCount = products.filter((p) => p.category === 'Drip').length;
  const basalProductsCount = basalDoses.length;
  const totalProducts = products.length + basalDoses.length;

  const nowDate = new Date(now);
  const currentYear = nowDate.getFullYear();
  const currentMonth = nowDate.getMonth();
  const startOfToday = new Date(currentYear, currentMonth, nowDate.getDate()).getTime();
  const msPerDay = 24 * 60 * 60 * 1000;

  let thisMonthSchedulesCount = 0;
  let spraySchedules = 0;
  let dripSchedules = 0;
  let basalSchedules = 0;
  const farmerSet = new Set<string>();
  const dayCountMap = new Map<string, number>();

  // Build 7-day rolling window (6 days ago -> today)
  const last7DaysSeries: DailySharePoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(currentYear, currentMonth, nowDate.getDate() - offset);
    const key = toLocalDateKey(dayDate.getTime());
    dayCountMap.set(key, 0);
    last7DaysSeries.push({
      dateKey: key,
      dayLabel: WEEKDAYS_SHORT[dayDate.getDay()],
      shortDate: `${dayDate.getDate()} ${MONTHS_SHORT[dayDate.getMonth()]}`,
      count: 0,
      isToday: offset === 0,
    });
  }

  for (const item of history) {
    const sharedDate = new Date(item.sharedAt);
    if (!Number.isNaN(sharedDate.getTime())) {
      if (
        sharedDate.getFullYear() === currentYear &&
        sharedDate.getMonth() === currentMonth
      ) {
        thisMonthSchedulesCount += 1;
      }
      const key = toLocalDateKey(item.sharedAt);
      if (dayCountMap.has(key)) {
        dayCountMap.set(key, (dayCountMap.get(key) ?? 0) + 1);
      }
    }

    const normalizedFarmer = item.farmerName.trim().toLowerCase();
    if (normalizedFarmer.length > 0) {
      farmerSet.add(normalizedFarmer);
    }

    const categories = getHistoryRecordCategories(item);
    for (const cat of categories) {
      if (cat === 'spray') spraySchedules += 1;
      else if (cat === 'drip') dripSchedules += 1;
      else if (cat === 'basal') basalSchedules += 1;
    }
  }

  for (const point of last7DaysSeries) {
    point.count = dayCountMap.get(point.dateKey) ?? 0;
  }

  const sortedHistory = [...history].sort((a, b) => b.sharedAt - a.sharedAt);

  const recentSchedules: RecentScheduleItem[] = sortedHistory.slice(0, 5).map((item) => {
    const firstCategoryDate = item.categoryDates?.find((d) => d.date.trim().length > 0)?.date.trim();
    const firstScheduleDate =
      firstCategoryDate || item.scheduleDates?.find((d) => d.trim().length > 0)?.trim();
    return {
      id: item.id,
      farmerName: item.farmerName,
      categoryLabel: formatHistoryRecordCategoriesLabel(item),
      dateLabel: firstScheduleDate || formatShortCalendarDate(item.sharedAt),
      sharedAt: item.sharedAt,
    };
  });

  const upcomingRaw: UpcomingScheduleDateItem[] = [];
  for (const item of sortedHistory) {
    if (Array.isArray(item.categoryDates) && item.categoryDates.length > 0) {
      for (let idx = 0; idx < item.categoryDates.length; idx += 1) {
        const entry = item.categoryDates[idx];
        const dateText = entry?.date?.trim() ?? '';
        const ts = parseScheduleDateToTimestamp(dateText);
        if (ts !== null && ts >= startOfToday) {
          const daysUntil = Math.round((ts - startOfToday) / msPerDay);
          upcomingRaw.push({
            key: `${item.id}_${entry.category}_${idx}_${dateText}`,
            farmerName: item.farmerName,
            categoryLabel: formatCategoryDisplayLabel(entry.category),
            dateText: formatShortCalendarDate(ts),
            timestamp: ts,
            daysUntil,
          });
        }
      }
      continue;
    }

    const dates = item.scheduleDates ?? [];
    for (let idx = 0; idx < dates.length; idx += 1) {
      const dateText = dates[idx].trim();
      const ts = parseScheduleDateToTimestamp(dateText);
      if (ts !== null && ts >= startOfToday) {
        const daysUntil = Math.round((ts - startOfToday) / msPerDay);
        upcomingRaw.push({
          key: `${item.id}_${idx}_${dateText}`,
          farmerName: item.farmerName,
          categoryLabel: formatCategoryDisplayLabel(item.category),
          dateText: formatShortCalendarDate(ts),
          timestamp: ts,
          daysUntil,
        });
      }
    }
  }

  upcomingRaw.sort((a, b) => {
    if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
    return a.farmerName.localeCompare(b.farmerName);
  });

  return {
    totalProducts,
    sprayProductsCount,
    dripProductsCount,
    basalProductsCount,
    totalSchedulesShared: history.length,
    thisMonthSchedulesCount,
    totalFarmersCount: farmerSet.size,
    categoryDistribution: {
      spray: spraySchedules,
      drip: dripSchedules,
      basal: basalSchedules,
      total: spraySchedules + dripSchedules + basalSchedules,
    },
    last7DaysSeries,
    recentSchedules,
    upcomingDates: upcomingRaw.slice(0, 6),
  };
}
