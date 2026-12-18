import {
  getDateBlockChannelItems,
  getEffectiveCategorySections,
  getLineDisplayDose,
  type ScheduleCategory,
  type ScheduleChannel,
  type ScheduleDateBlock,
  type ScheduleDraft,
  type ScheduleLineItem,
} from './scheduleLogic';
import {
  clampHeaderTopPercent,
  clampScheduleFontPercent,
  DEFAULT_SCHEDULE_FONT_PERCENT,
} from './templateLogic';

export const A4_WIDTH = 2480; // A4 300 DPI width
export const A4_HEIGHT = 3508; // A4 300 DPI height
export const A4_MARGIN_X = 96;
export const A4_MARGIN_BOTTOM = 76;

export type FontWeight = 600 | 700;
export type TextMeasureFn = (text: string, fontSize: number, weight: FontWeight) => number;

export interface RenderedProductRow {
  lineId: string;
  nameLines: string[];
  doseText: string;
  y: number;
  height: number;
}

export interface RenderedDateSection {
  dateId: string;
  dateLabel: string;
  dateLines: string[];
  y: number;
  rows: RenderedProductRow[];
}

export interface RenderedColumnPlan {
  x: number;
  width: number;
  headerText: string;
  headerLines: string[];
  headerY: number;
  sections: RenderedDateSection[];
}

export interface RenderedBasalPlan {
  x: number;
  width: number;
  headerText: string;
  headerLines: string[];
  headerY: number;
  rows: RenderedProductRow[];
}

export interface RenderedCategorySectionPlan {
  category: ScheduleCategory;
  x: number;
  width: number;
  headerText: string;
  headerLines: string[];
  headerY: number;
  headerLineY: number;
  sections: RenderedDateSection[];
}

export interface A4LayoutPlan {
  width: number;
  height: number;
  fontPercent: number;
  scale: number;
  fitsWithinPage: boolean;
  headerTopPercent: number;
  startY: number;
  maxBottomY: number;
  usedBottomY: number;
  selectedCategory: ScheduleCategory | null;
  hasBasal: boolean;
  farmerText: string;
  farmerLines: string[];
  farmerY: number;
  farmerFontSize: number;
  farmerLineHeight: number;
  farmerDividerY: number;
  columnsTopY: number;
  columnHeaderLineY: number;
  columnHeaderFontSize: number;
  columnHeaderLineHeight: number;
  dateFontSize: number;
  dateLineHeight: number;
  rowFontSize: number;
  rowLineHeight: number;
  singleColumn: RenderedColumnPlan | null;
  orderedSections: RenderedCategorySectionPlan[];
  sprayColumn: RenderedColumnPlan;
  basalColumn: RenderedBasalPlan | null;
  dripColumn: RenderedColumnPlan;
  dividersX: number[];
}

function splitGraphemes(word: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
    return Array.from(segmenter.segment(word), (s) => s.segment);
  }
  return Array.from(word);
}

function splitWordToFit(
  word: string,
  maxWidth: number,
  fontSize: number,
  weight: FontWeight,
  measureText: TextMeasureFn
): string[] {
  const parts: string[] = [];
  let current = '';
  for (const ch of splitGraphemes(word)) {
    const candidate = current + ch;
    if (current.length > 0 && measureText(candidate, fontSize, weight) > maxWidth) {
      parts.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current) {
    parts.push(current);
  }
  return parts.length > 0 ? parts : [word];
}

export function wrapTextLines(
  text: string,
  maxWidth: number,
  fontSize: number,
  weight: FontWeight,
  measureText: TextMeasureFn
): string[] {
  const cleaned = text.normalize('NFC').trim();
  if (!cleaned) return [''];

  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureText(candidate, fontSize, weight) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
    }

    if (measureText(word, fontSize, weight) <= maxWidth) {
      current = word;
    } else {
      const chunks = splitWordToFit(word, maxWidth, fontSize, weight, measureText);
      for (let i = 0; i < chunks.length - 1; i++) {
        lines.push(chunks[i]);
      }
      current = chunks[chunks.length - 1];
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function layoutRows(
  items: readonly ScheduleLineItem[],
  startY: number,
  colWidth: number,
  rowFontSize: number,
  rowLineHeight: number,
  itemGap: number,
  doseGap: number,
  measureText: TextMeasureFn
): {rows: RenderedProductRow[]; endY: number; fitsHorizontally: boolean} {
  let y = startY;
  let fitsHorizontally = true;
  const rows: RenderedProductRow[] = [];

  for (const item of items) {
    const doseText = getLineDisplayDose(item) || '—';
    const doseWidth = measureText(doseText, rowFontSize, 700);
    if (doseWidth + doseGap + 80 > colWidth) {
      fitsHorizontally = false;
    }
    const maxNameWidth = Math.max(80, colWidth - doseWidth - doseGap);
    const nameLines = wrapTextLines(item.name, maxNameWidth, rowFontSize, 600, measureText);
    const height = nameLines.length * rowLineHeight + itemGap;

    rows.push({
      lineId: item.lineId,
      nameLines,
      doseText,
      y,
      height,
    });
    y += height;
  }

  return {rows, endY: y, fitsHorizontally};
}

function getSingleCategoryHeading(category: ScheduleCategory): string {
  if (category === 'spray') return 'SPRAY (200 LITRE WATER)';
  if (category === 'basal') return 'BASAL DOSE';
  return 'DRIP (PER ACRE)';
}

function buildPlanAtFontPercent(
  draft: ScheduleDraft,
  headerTopPercent: number,
  fontPercent: number,
  measureText: TextMeasureFn
): A4LayoutPlan {
  const clampedTopPercent = clampHeaderTopPercent(headerTopPercent);
  const clampedFontPercent = clampScheduleFontPercent(fontPercent);
  const scale = clampedFontPercent / 100;

  const startY = Math.round((clampedTopPercent / 100) * A4_HEIGHT);
  const maxBottomY = A4_HEIGHT - A4_MARGIN_BOTTOM;

  const contentWidth = A4_WIDTH - A4_MARGIN_X * 2;

  const farmerFontSize = Math.round(54 * scale);
  const farmerLineHeight = Math.round(farmerFontSize * 1.24);
  const columnHeaderFontSize = Math.round(35 * scale);
  const columnHeaderLineHeight = Math.round(columnHeaderFontSize * 1.22);
  const dateFontSize = Math.round(34 * scale);
  const dateLineHeight = Math.round(dateFontSize * 1.25);
  const rowFontSize = Math.round(31 * scale);
  const rowLineHeight = Math.round(rowFontSize * 1.32);

  const itemGap = Math.max(8, Math.round(16 * scale));
  const dateBlockGap = Math.max(14, Math.round(30 * scale));
  const doseGap = Math.max(18, Math.round(28 * scale));

  const trimmedFarmer = draft.farmerName.normalize('NFC').trim();
  const farmerText = trimmedFarmer ? `Farmer: ${trimmedFarmer}` : 'Unnamed Farmer';
  const farmerLines = wrapTextLines(farmerText, contentWidth, farmerFontSize, 700, measureText);
  const farmerY = startY + farmerFontSize;
  const farmerLastBaselineY = farmerY + (farmerLines.length - 1) * farmerLineHeight;
  const farmerDividerY = farmerLastBaselineY + Math.round(22 * scale);
  const columnsTopY = farmerDividerY + Math.round(24 * scale);

  const buildChannelSectionsFromBlocks = (
    blocks: readonly ScheduleDateBlock[],
    channel: ScheduleChannel,
    colWidth: number,
    itemsStartY: number
  ): {sections: RenderedDateSection[]; endY: number; fitsHorizontally: boolean} => {
    let y = itemsStartY;
    let fitsHorizontally = true;
    const sections: RenderedDateSection[] = [];

    blocks.forEach((dateBlock, idx) => {
      const items = getDateBlockChannelItems(dateBlock, channel);
      if (items.length === 0) return;

      const dateLabel = dateBlock.dateText.trim() || `Date ${idx + 1}`;
      const dateLines = wrapTextLines(dateLabel, colWidth, dateFontSize, 700, measureText);
      const sectionY = y;
      const dateHeight = dateLines.length * dateLineHeight + Math.round(8 * scale);
      const rowsStartY = sectionY + dateHeight;
      const rowLayout = layoutRows(
        items,
        rowsStartY,
        colWidth,
        rowFontSize,
        rowLineHeight,
        itemGap,
        doseGap,
        measureText
      );
      if (!rowLayout.fitsHorizontally) {
        fitsHorizontally = false;
      }
      sections.push({
        dateId: dateBlock.id,
        dateLabel,
        dateLines,
        y: sectionY,
        rows: rowLayout.rows,
      });
      y = rowLayout.endY + dateBlockGap;
    });

    const finalY = sections.length > 0 ? y - dateBlockGap : itemsStartY;
    return {sections, endY: finalY, fitsHorizontally};
  };

  const buildChannelSections = (
    channel: ScheduleChannel,
    colWidth: number,
    itemsStartY: number
  ) => buildChannelSectionsFromBlocks(draft.dates, channel, colWidth, itemsStartY);

  const rawEffectiveSections = getEffectiveCategorySections(draft);
  const nonEmptySections = rawEffectiveSections.filter((sec) =>
    sec.dates.some((d) => getDateBlockChannelItems(d, sec.category).length > 0)
  );
  const effectiveSections = nonEmptySections.length > 0 ? nonEmptySections : rawEffectiveSections;

  // Side-by-side equal-width columns (1 full width, 2 equal columns, or 3 equal columns in Spray -> Basal Dose -> Drip order)
  if (effectiveSections.length >= 1) {
    const colCount = effectiveSections.length;
    const gap = colCount === 1 ? 0 : colCount === 2 ? 64 : 52;
    const colWidth =
      colCount === 1
        ? contentWidth
        : Math.floor((contentWidth - gap * (colCount - 1)) / colCount);

    const dividersX: number[] = [];
    for (let i = 0; i < colCount - 1; i += 1) {
      const prevColRight = A4_MARGIN_X + (i + 1) * colWidth + i * gap;
      dividersX.push(prevColRight + gap / 2);
    }

    const headerMeta = effectiveSections.map((sec) => {
      const headerText = getSingleCategoryHeading(sec.category);
      const headerLines = wrapTextLines(
        headerText,
        colWidth,
        columnHeaderFontSize,
        700,
        measureText
      );
      return {category: sec.category, dates: sec.dates, headerText, headerLines};
    });

    const maxHeaderLines = Math.max(...headerMeta.map((h) => h.headerLines.length), 1);
    const columnHeaderY = columnsTopY + columnHeaderFontSize;
    const lastHeaderBaselineY = columnHeaderY + (maxHeaderLines - 1) * columnHeaderLineHeight;
    const columnHeaderLineY = lastHeaderBaselineY + Math.round(18 * scale);
    const itemsStartY = columnHeaderLineY + Math.round(28 * scale);

    let maxEndY = columnHeaderLineY + 20;
    let allHorizontalFit = true;
    const orderedSections: RenderedCategorySectionPlan[] = [];

    headerMeta.forEach((meta, idx) => {
      const colX = A4_MARGIN_X + idx * (colWidth + gap);
      const channelResult = buildChannelSectionsFromBlocks(
        meta.dates,
        meta.category,
        colWidth,
        itemsStartY
      );
      if (!channelResult.fitsHorizontally) {
        allHorizontalFit = false;
      }
      if (channelResult.endY > maxEndY) {
        maxEndY = channelResult.endY;
      }
      orderedSections.push({
        category: meta.category,
        x: colX,
        width: colWidth,
        headerText: meta.headerText,
        headerLines: meta.headerLines,
        headerY: columnHeaderY,
        headerLineY: columnHeaderLineY,
        sections: channelResult.sections,
      });
    });

    const emptyCol: RenderedColumnPlan = {
      x: A4_MARGIN_X,
      width: 0,
      headerText: '',
      headerLines: [],
      headerY: columnHeaderY,
      sections: [],
    };

    const singlePlan = orderedSections[0];
    const singleColumn: RenderedColumnPlan | null =
      colCount === 1
        ? {
            x: singlePlan.x,
            width: singlePlan.width,
            headerText: singlePlan.headerText,
            headerLines: singlePlan.headerLines,
            headerY: singlePlan.headerY,
            sections: singlePlan.sections,
          }
        : null;

    const sprayPlan = orderedSections.find((s) => s.category === 'spray');
    const dripPlan = orderedSections.find((s) => s.category === 'drip');
    const basalPlan = orderedSections.find((s) => s.category === 'basal');

    const usedBottomY = maxEndY;
    const fitsWithinPage = usedBottomY <= maxBottomY && allHorizontalFit;

    return {
      width: A4_WIDTH,
      height: A4_HEIGHT,
      fontPercent: clampedFontPercent,
      scale,
      fitsWithinPage,
      headerTopPercent: clampedTopPercent,
      startY,
      maxBottomY,
      usedBottomY,
      selectedCategory: colCount === 1 ? effectiveSections[0].category : null,
      hasBasal: orderedSections.some((s) => s.category === 'basal'),
      farmerText,
      farmerLines,
      farmerY,
      farmerFontSize,
      farmerLineHeight,
      farmerDividerY,
      columnsTopY,
      columnHeaderLineY,
      columnHeaderFontSize,
      columnHeaderLineHeight,
      dateFontSize,
      dateLineHeight,
      rowFontSize,
      rowLineHeight,
      singleColumn,
      orderedSections,
      sprayColumn: sprayPlan
        ? {
            x: sprayPlan.x,
            width: sprayPlan.width,
            headerText: sprayPlan.headerText,
            headerLines: sprayPlan.headerLines,
            headerY: sprayPlan.headerY,
            sections: sprayPlan.sections,
          }
        : emptyCol,
      basalColumn: basalPlan
        ? {
            x: basalPlan.x,
            width: basalPlan.width,
            headerText: basalPlan.headerText,
            headerLines: basalPlan.headerLines,
            headerY: basalPlan.headerY,
            rows: basalPlan.sections.flatMap((s) => s.rows),
          }
        : null,
      dripColumn: dripPlan
        ? {
            x: dripPlan.x,
            width: dripPlan.width,
            headerText: dripPlan.headerText,
            headerLines: dripPlan.headerLines,
            headerY: dripPlan.headerY,
            sections: dripPlan.sections,
          }
        : emptyCol,
      dividersX,
    };
  }

  // Fallback multi-column mode for legacy uncategorized drafts
  const hasBasal = draft.basalDoses.length > 0;
  let sprayX: number;
  let sprayW: number;
  let basalX = 0;
  let basalW = 0;
  let dripX: number;
  let dripW: number;
  let dividersX: number[];

  if (hasBasal) {
    const gap = 48;
    const usable = contentWidth - gap * 2;
    sprayW = Math.round(usable * 0.36);
    basalW = Math.round(usable * 0.28);
    dripW = usable - sprayW - basalW;

    sprayX = A4_MARGIN_X;
    basalX = sprayX + sprayW + gap;
    dripX = basalX + basalW + gap;
    dividersX = [sprayX + sprayW + gap / 2, basalX + basalW + gap / 2];
  } else {
    const gap = 64;
    sprayW = Math.floor((contentWidth - gap) / 2);
    dripW = contentWidth - gap - sprayW;
    sprayX = A4_MARGIN_X;
    dripX = sprayX + sprayW + gap;
    dividersX = [sprayX + sprayW + gap / 2];
  }

  const sprayHeaderText = 'SPRAY (200 LITRE WATER)';
  const basalHeaderText = 'BASAL DOSE';
  const dripHeaderText = 'DRIP (PER ACRE)';

  const sprayHeaderLines = wrapTextLines(
    sprayHeaderText,
    sprayW,
    columnHeaderFontSize,
    700,
    measureText
  );
  const basalHeaderLines = hasBasal
    ? wrapTextLines(basalHeaderText, basalW, columnHeaderFontSize, 700, measureText)
    : [];
  const dripHeaderLines = wrapTextLines(
    dripHeaderText,
    dripW,
    columnHeaderFontSize,
    700,
    measureText
  );

  const maxHeaderLines = Math.max(
    sprayHeaderLines.length,
    dripHeaderLines.length,
    basalHeaderLines.length || 1
  );
  const columnHeaderY = columnsTopY + columnHeaderFontSize;
  const lastHeaderBaselineY = columnHeaderY + (maxHeaderLines - 1) * columnHeaderLineHeight;
  const columnHeaderLineY = lastHeaderBaselineY + Math.round(18 * scale);
  const itemsStartY = columnHeaderLineY + Math.round(28 * scale);

  const sprayResult = buildChannelSections('spray', sprayW, itemsStartY);
  const dripResult = buildChannelSections('drip', dripW, itemsStartY);
  let allHorizontalFit = sprayResult.fitsHorizontally && dripResult.fitsHorizontally;

  let basalColumn: RenderedBasalPlan | null = null;
  let basalEndY = itemsStartY;
  if (hasBasal) {
    const basalLayout = layoutRows(
      draft.basalDoses,
      itemsStartY,
      basalW,
      rowFontSize,
      rowLineHeight,
      itemGap,
      doseGap,
      measureText
    );
    if (!basalLayout.fitsHorizontally) {
      allHorizontalFit = false;
    }
    basalColumn = {
      x: basalX,
      width: basalW,
      headerText: basalHeaderText,
      headerLines: basalHeaderLines,
      headerY: columnHeaderY,
      rows: basalLayout.rows,
    };
    basalEndY = basalLayout.endY;
  }

  const usedBottomY = Math.max(sprayResult.endY, dripResult.endY, basalEndY, columnHeaderLineY + 20);
  const fitsWithinPage = usedBottomY <= maxBottomY && allHorizontalFit;

  return {
    width: A4_WIDTH,
    height: A4_HEIGHT,
    fontPercent: clampedFontPercent,
    scale,
    fitsWithinPage,
    headerTopPercent: clampedTopPercent,
    startY,
    maxBottomY,
    usedBottomY,
    selectedCategory: null,
    hasBasal,
    farmerText,
    farmerLines,
    farmerY,
    farmerFontSize,
    farmerLineHeight,
    farmerDividerY,
    columnsTopY,
    columnHeaderLineY,
    columnHeaderFontSize,
    columnHeaderLineHeight,
    dateFontSize,
    dateLineHeight,
    rowFontSize,
    rowLineHeight,
    singleColumn: null,
    orderedSections: [],
    sprayColumn: {
      x: sprayX,
      width: sprayW,
      headerText: sprayHeaderText,
      headerLines: sprayHeaderLines,
      headerY: columnHeaderY,
      sections: sprayResult.sections,
    },
    basalColumn,
    dripColumn: {
      x: dripX,
      width: dripW,
      headerText: dripHeaderText,
      headerLines: dripHeaderLines,
      headerY: columnHeaderY,
      sections: dripResult.sections,
    },
    dividersX,
  };
}

export function computeA4LayoutPlan(
  draft: ScheduleDraft,
  headerTopPercent: number,
  measureText: TextMeasureFn,
  fontPercent: number = DEFAULT_SCHEDULE_FONT_PERCENT
): A4LayoutPlan {
  // Exact font size selected by user — zero auto-shrinking or auto-growing
  return buildPlanAtFontPercent(draft, headerTopPercent, fontPercent, measureText);
}
