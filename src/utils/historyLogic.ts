import type {ScheduleCategory} from './scheduleLogic';

export type HistoryActionType = 'shared' | 'downloaded';

export interface HistoryCategoryDateEntry {
  category: ScheduleCategory;
  date: string;
}

export interface HistoryRecord {
  id: string;
  farmerName: string;
  sharedAt: number;
  actionType: HistoryActionType;
  fileName: string;
  imageDataUrl: string;
  thumbnailDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  dateCount: number;
  category?: ScheduleCategory | null;
  categories?: ScheduleCategory[];
  scheduleDates?: string[];
  categoryDates?: HistoryCategoryDateEntry[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatHistoryDate(timestamp: number): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return 'Unknown date';
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTHS[d.getMonth()];
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
}

export function normalizeHistoryFarmerName(farmerName: string): string {
  const trimmed = farmerName.trim();
  return trimmed || 'Unnamed Farmer';
}

export function toggleSelectedHistoryId(
  selectedIds: readonly string[],
  id: string
): string[] {
  if (selectedIds.includes(id)) {
    return selectedIds.filter((item) => item !== id);
  }
  return [...selectedIds, id];
}

export function toggleSelectAllHistory(
  items: readonly HistoryRecord[],
  currentlyAllSelected: boolean
): string[] {
  if (currentlyAllSelected) {
    return [];
  }
  return items.map((item) => item.id);
}

export function removeHistoryIds(
  items: readonly HistoryRecord[],
  idsToDelete: readonly string[]
): HistoryRecord[] {
  const deleteSet = new Set(idsToDelete);
  return items.filter((item) => !deleteSet.has(item.id));
}

export function filterValidSelectedIds(
  selectedIds: readonly string[],
  items: readonly HistoryRecord[]
): string[] {
  const validSet = new Set(items.map((item) => item.id));
  return selectedIds.filter((id) => validSet.has(id));
}

export function buildDeleteConfirmText(count: number, farmerName?: string): string {
  if (count <= 1) {
    const label = farmerName?.trim() || 'this schedule';
    return `Delete saved schedule for "${label}" from History?`;
  }
  return `Delete ${count} saved schedules from History?`;
}

export function buildDeleteSuccessMessage(count: number): string {
  return count <= 1 ? 'History deleted' : `${count} histories deleted`;
}

function categorySearchLabels(category: ScheduleCategory): string[] {
  if (category === 'spray') return ['spray'];
  if (category === 'basal') return ['basal dose', 'basal'];
  if (category === 'drip') return ['drip'];
  return [];
}

function expandDateSearchVariants(dateText: string): string[] {
  const trimmed = dateText.trim();
  if (!trimmed) return [];
  const variants = [trimmed];

  // Match "DD MMM YYYY" (e.g., "18 Jun 2026") and add numeric DD/MM/YYYY & DD-MM-YYYY variants
  const namedMatch = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/.exec(trimmed);
  if (namedMatch) {
    const day = namedMatch[1].padStart(2, '0');
    const monthIndex = MONTHS.findIndex((m) => m.toLowerCase() === namedMatch[2].toLowerCase());
    if (monthIndex >= 0) {
      const month = String(monthIndex + 1).padStart(2, '0');
      const year = namedMatch[3];
      variants.push(`${day}/${month}/${year}`, `${day}-${month}-${year}`);
    }
  }
  return variants;
}

export function filterHistoryRecords(
  items: readonly HistoryRecord[],
  query: string
): HistoryRecord[] {
  const normalizedQuery = query.normalize('NFC').trim().toLowerCase();
  if (!normalizedQuery) {
    return [...items];
  }

  return items.filter((item) => {
    const tokens: string[] = [
      item.farmerName,
      item.fileName,
      ...expandDateSearchVariants(formatHistoryDate(item.sharedAt)),
    ];

    const d = new Date(item.sharedAt);
    if (!Number.isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      tokens.push(`${dd}/${mm}/${yyyy}`, `${dd}-${mm}-${yyyy}`);
    }

    const categories = new Set<ScheduleCategory>();
    if (Array.isArray(item.categories)) {
      for (const c of item.categories) categories.add(c);
    }
    if (item.category) {
      categories.add(item.category);
    }
    if (Array.isArray(item.categoryDates)) {
      for (const entry of item.categoryDates) {
        categories.add(entry.category);
        tokens.push(...expandDateSearchVariants(entry.date));
      }
    }
    for (const cat of categories) {
      tokens.push(...categorySearchLabels(cat));
    }

    if (Array.isArray(item.scheduleDates)) {
      for (const dateStr of item.scheduleDates) {
        tokens.push(...expandDateSearchVariants(dateStr));
      }
    }

    const searchable = tokens.join(' ').normalize('NFC').toLowerCase();
    return searchable.includes(normalizedQuery);
  });
}

