import {
  filterAndSortCatalog,
  formatCleanNumber,
  formatSmartDose,
  type FormulationType,
  type ProductRecord,
  type ProductSortFilter,
} from './productLogic';

export type ScheduleChannel = 'spray' | 'basal' | 'drip';
export type ScheduleCategory = ScheduleChannel;

export interface ScheduleLineItem {
  lineId: string;
  sourceId: string;
  name: string;
  originalDoseValue: number;
  doseValue: number;
  doseRaw: string;
  formulation: FormulationType;
  information: string;
}

export interface ScheduleDateBlock {
  id: string;
  dateText: string;
  sprayProducts: ScheduleLineItem[];
  basalProducts: ScheduleLineItem[];
  dripProducts: ScheduleLineItem[];
}

export interface ScheduleDraft {
  farmerName: string;
  category: ScheduleCategory | null;
  dates: ScheduleDateBlock[];
  basalDoses: ScheduleLineItem[];
}

export type LineScope =
  | {kind: 'date'; dateId: string; channel: ScheduleChannel}
  | {kind: 'basal'};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatCalendarDateForInput(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) {
    return isoDate;
  }
  return `${String(day).padStart(2, '0')} ${MONTHS_SHORT[monthIdx]} ${year}`;
}

export function normalizeScheduleDateDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIdx = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')} ${MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const monthIdx = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')} ${MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }
  return raw;
}

export function createEmptyDateBlock(id: string): ScheduleDateBlock {
  return {
    id,
    dateText: '',
    sprayProducts: [],
    basalProducts: [],
    dripProducts: [],
  };
}

export function createInitialScheduleDraft(
  firstDateId: string,
  category: ScheduleCategory | null = null
): ScheduleDraft {
  return {
    farmerName: '',
    category,
    dates: [createEmptyDateBlock(firstDateId)],
    basalDoses: [],
  };
}

export function createScheduleLineItem(product: ProductRecord, lineId: string): ScheduleLineItem {
  return {
    lineId,
    sourceId: product.id,
    name: product.name,
    originalDoseValue: product.doseValue,
    doseValue: product.doseValue,
    doseRaw: formatCleanNumber(product.doseValue),
    formulation: product.formulation,
    information: product.information,
  };
}

export function getDateBlockChannelItems(
  dateBlock: ScheduleDateBlock,
  channel: ScheduleChannel
): ScheduleLineItem[] {
  if (channel === 'spray') return dateBlock.sprayProducts;
  if (channel === 'basal') return dateBlock.basalProducts ?? [];
  return dateBlock.dripProducts;
}

function setDateBlockChannelItems(
  dateBlock: ScheduleDateBlock,
  channel: ScheduleChannel,
  items: ScheduleLineItem[]
): ScheduleDateBlock {
  if (channel === 'spray') return {...dateBlock, sprayProducts: items};
  if (channel === 'basal') return {...dateBlock, basalProducts: items};
  return {...dateBlock, dripProducts: items};
}

export function addNextDateBlock(draft: ScheduleDraft, newDateId: string): ScheduleDraft {
  return {
    ...draft,
    dates: [...draft.dates, createEmptyDateBlock(newDateId)],
  };
}

export function removeDateBlock(draft: ScheduleDraft, dateId: string): ScheduleDraft {
  if (draft.dates.length <= 1) {
    return draft;
  }
  return {
    ...draft,
    dates: draft.dates.filter((d) => d.id !== dateId),
  };
}

export function updateDateBlockText(
  draft: ScheduleDraft,
  dateId: string,
  dateText: string
): ScheduleDraft {
  return {
    ...draft,
    dates: draft.dates.map((d) => (d.id === dateId ? {...d, dateText} : d)),
  };
}

export function addProductToDateBlock(
  draft: ScheduleDraft,
  dateId: string,
  channel: ScheduleChannel,
  product: ProductRecord,
  lineId: string
): ScheduleDraft {
  const newLine = createScheduleLineItem(product, lineId);
  return {
    ...draft,
    dates: draft.dates.map((d) => {
      if (d.id !== dateId) return d;
      return setDateBlockChannelItems(d, channel, [
        ...getDateBlockChannelItems(d, channel),
        newLine,
      ]);
    }),
  };
}

export function addBasalToDraft(
  draft: ScheduleDraft,
  basalProduct: ProductRecord,
  lineId: string
): ScheduleDraft {
  const newLine = createScheduleLineItem(basalProduct, lineId);
  return {
    ...draft,
    basalDoses: [...draft.basalDoses, newLine],
  };
}

function mapLineTemporaryDose(item: ScheduleLineItem, rawValue: string): ScheduleLineItem {
  const parsed = Number(rawValue);
  const valid = rawValue.trim() !== '' && Number.isFinite(parsed) && parsed > 0;
  return {
    ...item,
    doseRaw: rawValue,
    doseValue: valid ? parsed : item.doseValue,
  };
}

export function updateLineTemporaryDose(
  draft: ScheduleDraft,
  scope: LineScope,
  lineId: string,
  rawValue: string
): ScheduleDraft {
  if (scope.kind === 'basal') {
    return {
      ...draft,
      basalDoses: draft.basalDoses.map((item) =>
        item.lineId === lineId ? mapLineTemporaryDose(item, rawValue) : item
      ),
    };
  }

  return {
    ...draft,
    dates: draft.dates.map((d) => {
      if (d.id !== scope.dateId) return d;
      const updated = getDateBlockChannelItems(d, scope.channel).map((item) =>
        item.lineId === lineId ? mapLineTemporaryDose(item, rawValue) : item
      );
      return setDateBlockChannelItems(d, scope.channel, updated);
    }),
  };
}

export function resetLineDoseToOriginal(
  draft: ScheduleDraft,
  scope: LineScope,
  lineId: string
): ScheduleDraft {
  const resetItem = (item: ScheduleLineItem): ScheduleLineItem =>
    item.lineId === lineId
      ? {
          ...item,
          doseValue: item.originalDoseValue,
          doseRaw: formatCleanNumber(item.originalDoseValue),
        }
      : item;

  if (scope.kind === 'basal') {
    return {
      ...draft,
      basalDoses: draft.basalDoses.map(resetItem),
    };
  }

  return {
    ...draft,
    dates: draft.dates.map((d) => {
      if (d.id !== scope.dateId) return d;
      const updated = getDateBlockChannelItems(d, scope.channel).map(resetItem);
      return setDateBlockChannelItems(d, scope.channel, updated);
    }),
  };
}

export function removeLineFromDraft(
  draft: ScheduleDraft,
  scope: LineScope,
  lineId: string
): ScheduleDraft {
  if (scope.kind === 'basal') {
    return {
      ...draft,
      basalDoses: draft.basalDoses.filter((item) => item.lineId !== lineId),
    };
  }

  return {
    ...draft,
    dates: draft.dates.map((d) => {
      if (d.id !== scope.dateId) return d;
      const updated = getDateBlockChannelItems(d, scope.channel).filter(
        (item) => item.lineId !== lineId
      );
      return setDateBlockChannelItems(d, scope.channel, updated);
    }),
  };
}

export function isLineDoseValid(item: ScheduleLineItem): boolean {
  const parsed = Number(item.doseRaw);
  return item.doseRaw.trim() !== '' && Number.isFinite(parsed) && parsed > 0;
}

export function isLineDoseModified(item: ScheduleLineItem): boolean {
  return Math.abs(item.doseValue - item.originalDoseValue) > 1e-9;
}

export function getLineDisplayDose(item: ScheduleLineItem): string {
  return formatSmartDose(item.doseValue, item.formulation);
}

export interface ScheduleSummary {
  totalDates: number;
  sprayCount: number;
  basalCount: number;
  dripCount: number;
}

export function getScheduleSummary(draft: ScheduleDraft): ScheduleSummary {
  let sprayCount = 0;
  let basalDateCount = 0;
  let dripCount = 0;
  for (const d of draft.dates) {
    sprayCount += d.sprayProducts.length;
    basalDateCount += (d.basalProducts ?? []).length;
    dripCount += d.dripProducts.length;
  }
  return {
    totalDates: draft.dates.length,
    sprayCount,
    basalCount: basalDateCount + draft.basalDoses.length,
    dripCount,
  };
}

export function filterStrictCategoryProducts(
  products: readonly ProductRecord[],
  basalDoses: readonly ProductRecord[],
  category: ScheduleCategory | null
): ProductRecord[] {
  if (category === 'spray') {
    return products.filter((p) => p.category === 'Spray');
  }
  if (category === 'drip') {
    return products.filter((p) => p.category === 'Drip');
  }
  if (category === 'basal') {
    return [...basalDoses];
  }
  return [];
}

export function searchAndSortScheduleProducts(
  products: readonly ProductRecord[],
  basalDoses: readonly ProductRecord[],
  category: ScheduleCategory | null,
  searchQuery: string,
  sortBy: ProductSortFilter
): ProductRecord[] {
  const strictList = filterStrictCategoryProducts(products, basalDoses, category);
  return filterAndSortCatalog(strictList, searchQuery, sortBy);
}

export function validateScheduleBeforePreview(
  draft: ScheduleDraft
): {ok: true} | {ok: false; error: string} {
  const hasFarmer = draft.farmerName.trim().length > 0;
  const hasCategory =
    draft.category === 'spray' || draft.category === 'basal' || draft.category === 'drip';

  if (!hasFarmer && !hasCategory) {
    return {
      ok: false,
      error: 'Please enter Farmer Name and select a category (Spray, Basal Dose, or Drip) first.',
    };
  }
  if (!hasFarmer) {
    return {
      ok: false,
      error: 'Please enter Farmer Name before generating A4 preview.',
    };
  }
  if (!hasCategory) {
    return {
      ok: false,
      error: 'Please select Spray, Basal Dose, or Drip category before generating A4 preview.',
    };
  }
  return {ok: true};
}

export function hasScheduleCategoryProgress(draft: ScheduleDraft): boolean {
  if (draft.dates.length > 1 || draft.basalDoses.length > 0) {
    return true;
  }
  return draft.dates.some(
    (d) =>
      d.dateText.trim().length > 0 ||
      d.sprayProducts.length > 0 ||
      (d.basalProducts ?? []).length > 0 ||
      d.dripProducts.length > 0
  );
}

export function switchScheduleCategoryAndClear(
  draft: ScheduleDraft,
  nextCategory: ScheduleCategory,
  freshDateId: string
): ScheduleDraft {
  return {
    farmerName: draft.farmerName,
    category: nextCategory,
    dates: [createEmptyDateBlock(freshDateId)],
    basalDoses: [],
  };
}

export function getScheduleCategoryLabel(category: ScheduleCategory | null): string {
  if (category === 'spray') return 'Spray';
  if (category === 'basal') return 'Basal Dose';
  if (category === 'drip') return 'Drip';
  return 'Not Selected';
}

export function formatPickerProductLabel(product: ProductRecord): string {
  return `${product.name} - ${formatSmartDose(product.doseValue, product.formulation)}`;
}
