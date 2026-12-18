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
  return `Delete ${count} selected schedules from History?`;
}
