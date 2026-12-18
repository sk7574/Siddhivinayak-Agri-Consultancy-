import assert from 'node:assert/strict';
import test from 'node:test';
import type {ProductRecord} from './productLogic.ts';
import {
  addBasalToDraft,
  addNextDateBlock,
  addProductToDateBlock,
  createInitialScheduleDraft,
  normalizeScheduleDateDisplay,
  saveAndSwitchScheduleCategory,
  updateDateBlockText,
} from './scheduleLogic.ts';
import {
  A4_HEIGHT,
  A4_MARGIN_X,
  A4_WIDTH,
  computeA4LayoutPlan,
  wrapTextLines,
  type TextMeasureFn,
} from './a4LayoutEngine.ts';

const approxMeasure: TextMeasureFn = (text, fontSize, weight) => {
  const factor = weight === 700 ? 0.62 : 0.56;
  return text.length * fontSize * factor;
};

const makeProduct = (id: string, name: string, doseValue: number, formulation: 'Powder' | 'Liquid'): ProductRecord => ({
  id,
  name,
  doseValue,
  formulation,
  information: '',
  createdAt: 1000,
  updatedAt: 1000,
});

const P1 = makeProduct('p1', 'Copper Oxychloride 50% WP', 500, 'Powder');
const P2 = makeProduct('p2', 'Mancozeb 75% WP', 1500, 'Powder');
const P3 = makeProduct('p3', 'Humic Fulvic Liquid Concentrate', 250, 'Liquid');
const P4 = makeProduct('p4', 'Organic Pomegranate Root Booster Ultra Long Name', 2000, 'Liquid');
const B1 = makeProduct('b1', 'Neem Cake Basal Granules', 5000, 'Powder');
const B2 = makeProduct('b2', 'Bio Potash Humate Drench', 1500, 'Liquid');

test('A4 dimensions meet 300 DPI minimum (2480x3508) and A4 portrait ratio', () => {
  assert.ok(A4_WIDTH >= 2480);
  assert.ok(A4_HEIGHT >= 3508);
  const ratio = A4_WIDTH / A4_HEIGHT;
  assert.ok(Math.abs(ratio - 210 / 297) < 0.0005);
});

test('without basal dose, Left Spray and Right Drip use full width evenly', () => {
  let draft = createInitialScheduleDraft('d1');
  draft.farmerName = 'Ramesh Patil';
  draft = updateDateBlockText(draft, 'd1', '20 Dec 2026');
  draft = addProductToDateBlock(draft, 'd1', 'spray', P1, 'l1');
  draft = addProductToDateBlock(draft, 'd1', 'drip', P3, 'l2');

  const plan = computeA4LayoutPlan(draft, 22, approxMeasure, 130);
  assert.equal(plan.hasBasal, false);
  assert.equal(plan.basalColumn, null);
  assert.equal(plan.sprayColumn.x, A4_MARGIN_X);
  assert.equal(plan.dripColumn.x + plan.dripColumn.width, A4_WIDTH - A4_MARGIN_X);
  assert.equal(plan.farmerText, 'Farmer: Ramesh Patil');
  assert.equal(plan.fontPercent, 130);
});

test('4 dates with Spray, Drip, and Basal place Basal strictly in the middle at default 130% font', () => {
  let draft = createInitialScheduleDraft('d1');
  draft.farmerName = 'Suresh Deshmukh';

  const dateLabels = ['20 Dec 2026', '27 Dec 2026', '03 Jan 2027', '10 Jan 2027'];
  dateLabels.forEach((label, i) => {
    const dateId = i === 0 ? 'd1' : `d${i + 1}`;
    if (i > 0) {
      draft = addNextDateBlock(draft, dateId);
    }
    draft = updateDateBlockText(draft, dateId, label);
    draft = addProductToDateBlock(draft, dateId, 'spray', P1, `s_${i}_1`);
    draft = addProductToDateBlock(draft, dateId, 'spray', P2, `s_${i}_2`);
    draft = addProductToDateBlock(draft, dateId, 'spray', P3, `s_${i}_3`);
    draft = addProductToDateBlock(draft, dateId, 'drip', P3, `dr_${i}_1`);
    draft = addProductToDateBlock(draft, dateId, 'drip', P4, `dr_${i}_2`);
    draft = addProductToDateBlock(draft, dateId, 'drip', P2, `dr_${i}_3`);
  });
  draft = addBasalToDraft(draft, B1, 'b_1');
  draft = addBasalToDraft(draft, B2, 'b_2');

  const plan = computeA4LayoutPlan(draft, 22, approxMeasure, 130);
  assert.equal(plan.hasBasal, true);
  assert.ok(plan.basalColumn !== null);
  assert.ok(plan.sprayColumn.x + plan.sprayColumn.width < plan.basalColumn.x);
  assert.ok(plan.basalColumn.x + plan.basalColumn.width < plan.dripColumn.x);
  assert.equal(plan.sprayColumn.sections.length, 4);
  assert.equal(plan.dripColumn.sections.length, 4);
  assert.equal(plan.basalColumn.rows.length, 2);
  assert.equal(plan.fitsWithinPage, true);
  assert.ok(plan.usedBottomY <= plan.maxBottomY);
  assert.ok(plan.farmerY >= plan.startY);
});

test('selected font percent (160% vs 130%) applies strictly without auto-shrink and flags overflow at 200% with many dates', () => {
  let denseDraft = createInitialScheduleDraft('d1');
  for (let i = 0; i < 8; i++) {
    const id = i === 0 ? 'd1' : `d${i + 1}`;
    if (i > 0) denseDraft = addNextDateBlock(denseDraft, id);
    denseDraft = updateDateBlockText(denseDraft, id, `18 Dec 2026`);
    denseDraft = addProductToDateBlock(denseDraft, id, 'spray', P1, `s_${i}_1`);
    denseDraft = addProductToDateBlock(denseDraft, id, 'spray', P2, `s_${i}_2`);
    denseDraft = addProductToDateBlock(denseDraft, id, 'spray', P4, `s_${i}_3`);
    denseDraft = addProductToDateBlock(denseDraft, id, 'drip', P3, `dr_${i}_1`);
    denseDraft = addProductToDateBlock(denseDraft, id, 'drip', P4, `dr_${i}_2`);
  }

  const p130 = computeA4LayoutPlan(denseDraft, 22, approxMeasure, 130);
  const p160 = computeA4LayoutPlan(denseDraft, 22, approxMeasure, 160);
  const p200 = computeA4LayoutPlan(denseDraft, 22, approxMeasure, 200);

  assert.equal(p160.fontPercent, 160);
  assert.ok(p160.rowFontSize > p130.rowFontSize);
  assert.ok(p160.farmerFontSize > p130.farmerFontSize);
  // Exact scale preserved even when overflowing (never auto-shrunk)
  assert.equal(p200.fontPercent, 200);
  assert.ok(p200.rowFontSize > p160.rowFontSize);
  assert.equal(p200.fitsWithinPage, false);
  assert.equal(denseDraft.farmerName, '');
  assert.equal(p200.farmerText, 'Unnamed Farmer');
});

test('normalizeScheduleDateDisplay converts ISO and DD/MM/YYYY into DD MMM YYYY only', () => {
  assert.equal(normalizeScheduleDateDisplay('2026-12-18'), '18 Dec 2026');
  assert.equal(normalizeScheduleDateDisplay('18/12/2026'), '18 Dec 2026');
  assert.equal(normalizeScheduleDateDisplay('18 Dec 2026'), '18 Dec 2026');
});

test('single-category Spray, Basal Dose, and Drip schedules use full width and show only their own heading', () => {
  let sprayDraft = createInitialScheduleDraft('d1', 'spray');
  sprayDraft.farmerName = 'Ganesh Kulkarni';
  sprayDraft = updateDateBlockText(sprayDraft, 'd1', '18 Dec 2026');
  sprayDraft = addProductToDateBlock(sprayDraft, 'd1', 'spray', P1, 's1');

  const sprayPlan = computeA4LayoutPlan(sprayDraft, 22, approxMeasure, 130);
  assert.equal(sprayPlan.selectedCategory, 'spray');
  assert.ok(sprayPlan.singleColumn !== null);
  assert.equal(sprayPlan.singleColumn.headerText, 'SPRAY (200 LITRE WATER)');
  assert.equal(sprayPlan.singleColumn.x, A4_MARGIN_X);
  assert.equal(sprayPlan.singleColumn.width, A4_WIDTH - A4_MARGIN_X * 2);
  assert.equal(sprayPlan.dividersX.length, 0);

  let basalDraft = createInitialScheduleDraft('d1', 'basal');
  basalDraft.farmerName = 'Ganesh Kulkarni';
  basalDraft = updateDateBlockText(basalDraft, 'd1', '18 Dec 2026');
  basalDraft = addProductToDateBlock(basalDraft, 'd1', 'basal', B1, 'b1');
  const basalPlan = computeA4LayoutPlan(basalDraft, 22, approxMeasure, 130);
  assert.equal(basalPlan.singleColumn?.headerText, 'BASAL DOSE');
  assert.equal(basalPlan.singleColumn?.sections.length, 1);

  let dripDraft = createInitialScheduleDraft('d1', 'drip');
  dripDraft.farmerName = 'Ganesh Kulkarni';
  dripDraft = updateDateBlockText(dripDraft, 'd1', '18 Dec 2026');
  dripDraft = addProductToDateBlock(dripDraft, 'd1', 'drip', P3, 'dr1');
  const dripPlan = computeA4LayoutPlan(dripDraft, 22, approxMeasure, 130);
  assert.equal(dripPlan.singleColumn?.headerText, 'DRIP (PER ACRE)');
});

test('wrapTextLines keeps every wrapped line within maxWidth', () => {
  const lines = wrapTextLines(
    'SuperLongUnbrokenProductIdentifierWithoutSpaces1234567890 Plus Normal Words',
    180,
    20,
    600,
    approxMeasure
  );
  assert.ok(lines.length >= 2);
  for (const line of lines) {
    assert.ok(approxMeasure(line, 20, 600) <= 180 + 1e-6);
  }
});

test('Farmer Raj 3-category schedule (Spray 3 dates, Basal 3 dates, Drip 2 dates) lays out 3 equal columns side by side with gold dividers and independent flow', () => {
  let draft = createInitialScheduleDraft('dr1', 'drip');
  draft.farmerName = 'Raj';
  draft = updateDateBlockText(draft, 'dr1', '19 Dec 2026');
  draft = addProductToDateBlock(draft, 'dr1', 'drip', P3, 'ldr1');
  draft = addNextDateBlock(draft, 'dr2');
  draft = updateDateBlockText(draft, 'dr2', '26 Dec 2026');
  draft = addProductToDateBlock(draft, 'dr2', 'drip', P4, 'ldr2');

  draft = saveAndSwitchScheduleCategory(draft, 'spray', 's1');
  draft = updateDateBlockText(draft, 's1', '18 Dec 2026');
  draft = addProductToDateBlock(draft, 's1', 'spray', P1, 'ls1');
  draft = addNextDateBlock(draft, 's2');
  draft = updateDateBlockText(draft, 's2', '25 Dec 2026');
  draft = addProductToDateBlock(draft, 's2', 'spray', P2, 'ls2');
  draft = addNextDateBlock(draft, 's3');
  draft = updateDateBlockText(draft, 's3', '02 Jan 2027');
  draft = addProductToDateBlock(draft, 's3', 'spray', P4, 'ls3');

  draft = saveAndSwitchScheduleCategory(draft, 'basal', 'b1');
  draft = updateDateBlockText(draft, 'b1', '20 Dec 2026');
  draft = addProductToDateBlock(draft, 'b1', 'basal', B1, 'lb1');
  draft = addNextDateBlock(draft, 'b2');
  draft = updateDateBlockText(draft, 'b2', '27 Dec 2026');
  draft = addProductToDateBlock(draft, 'b2', 'basal', B2, 'lb2');
  draft = addNextDateBlock(draft, 'b3');
  draft = updateDateBlockText(draft, 'b3', '04 Jan 2027');
  draft = addProductToDateBlock(draft, 'b3', 'basal', B1, 'lb3');

  const plan = computeA4LayoutPlan(draft, 22, approxMeasure, 130);
  assert.deepEqual(
    plan.orderedSections.map((s) => s.category),
    ['spray', 'basal', 'drip']
  );

  const [sprayCol, basalCol, dripCol] = plan.orderedSections;
  // Fixed headings
  assert.equal(sprayCol.headerText, 'SPRAY (200 LITRE WATER)');
  assert.equal(basalCol.headerText, 'BASAL DOSE');
  assert.equal(dripCol.headerText, 'DRIP (PER ACRE)');

  // Equal column widths side by side (same top baseline, increasing X left-to-right)
  assert.equal(sprayCol.width, basalCol.width);
  assert.equal(basalCol.width, dripCol.width);
  assert.equal(sprayCol.headerY, basalCol.headerY);
  assert.equal(basalCol.headerY, dripCol.headerY);
  assert.ok(sprayCol.x + sprayCol.width < basalCol.x);
  assert.ok(basalCol.x + basalCol.width < dripCol.x);

  // Two thin vertical gold dividers centered between columns
  assert.equal(plan.dividersX.length, 2);
  assert.ok(plan.dividersX[0] > sprayCol.x + sprayCol.width && plan.dividersX[0] < basalCol.x);
  assert.ok(plan.dividersX[1] > basalCol.x + basalCol.width && plan.dividersX[1] < dripCol.x);

  // Independent date counts per column
  assert.equal(sprayCol.sections.length, 3);
  assert.equal(basalCol.sections.length, 3);
  assert.equal(dripCol.sections.length, 2);

  // Long product names wrap strictly within their column width (never overlapping next column)
  for (const col of plan.orderedSections) {
    for (const dateSec of col.sections) {
      for (const row of dateSec.rows) {
        const doseW = approxMeasure(row.doseText, plan.rowFontSize, 700);
        for (const line of row.nameLines) {
          assert.ok(approxMeasure(line, plan.rowFontSize, 600) + doseW < col.width);
        }
      }
    }
  }

  assert.equal(plan.fitsWithinPage, true);
});

test('2 saved categories divide A4 into 2 equal columns with 1 divider, ignoring any empty third category', () => {
  let draft = createInitialScheduleDraft('s1', 'spray');
  draft.farmerName = 'Raj';
  draft = updateDateBlockText(draft, 's1', '18 Dec 2026');
  draft = addProductToDateBlock(draft, 's1', 'spray', P1, 'ls1');

  draft = saveAndSwitchScheduleCategory(draft, 'drip', 'dr1');
  draft = updateDateBlockText(draft, 'dr1', '20 Dec 2026');
  draft = addProductToDateBlock(draft, 'dr1', 'drip', P3, 'ldr1');

  // Switch to Basal with empty date text only -> empty column must not show
  draft = saveAndSwitchScheduleCategory(draft, 'basal', 'b1');
  draft = updateDateBlockText(draft, 'b1', '22 Dec 2026');

  const plan = computeA4LayoutPlan(draft, 22, approxMeasure, 130);
  assert.deepEqual(
    plan.orderedSections.map((s) => s.category),
    ['spray', 'drip']
  );
  assert.equal(plan.orderedSections[0].width, plan.orderedSections[1].width);
  assert.equal(plan.orderedSections[0].headerY, plan.orderedSections[1].headerY);
  assert.equal(plan.dividersX.length, 1);
  assert.ok(
    plan.dividersX[0] > plan.orderedSections[0].x + plan.orderedSections[0].width &&
      plan.dividersX[0] < plan.orderedSections[1].x
  );
  assert.equal(plan.fitsWithinPage, true);
});

test('Marathi (Devanagari) farmer name renders cleanly in layout plan and wraps long words without breaking matras', () => {
  let draft = createInitialScheduleDraft('s1', 'spray');
  draft.farmerName = 'रमेश पाटील';
  draft = updateDateBlockText(draft, 's1', '18/06/2026');
  draft = addProductToDateBlock(draft, 's1', 'spray', P1, 'ls1');

  const plan = computeA4LayoutPlan(draft, 22, approxMeasure, 130);
  assert.equal(plan.farmerText, 'Farmer: रमेश पाटील');
  assert.deepEqual(plan.farmerLines, ['Farmer: रमेश पाटील']);
  assert.equal(plan.fitsWithinPage, true);

  // Verify grapheme wrapping never orphans combining Devanagari matras onto the next line
  const narrowMeasure = (text: string) => Array.from(new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(text)).length * 20;
  const wrapped = wrapTextLines('शेतकरीज्ञानेश्वरपाटील', 80, 40, 700, narrowMeasure);
  assert.ok(wrapped.length > 1);
  for (const part of wrapped) {
    assert.equal(/^\p{M}/u.test(part), false, `Orphaned combining mark at start of line: ${part}`);
  }
});

