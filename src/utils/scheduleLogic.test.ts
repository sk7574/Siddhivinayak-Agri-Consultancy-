import assert from 'node:assert/strict';
import test from 'node:test';
import type {ProductRecord} from './productLogic.ts';
import {
  addBasalToDraft,
  addNextDateBlock,
  addProductToDateBlock,
  createInitialScheduleDraft,
  filterStrictCategoryProducts,
  formatCalendarDateForInput,
  formatPickerProductLabel,
  getLineDisplayDose,
  getScheduleSummary,
  hasScheduleCategoryProgress,
  isLineDoseModified,
  removeDateBlock,
  removeLineFromDraft,
  resetLineDoseToOriginal,
  searchAndSortScheduleProducts,
  switchScheduleCategoryAndClear,
  updateDateBlockText,
  updateLineTemporaryDose,
  validateScheduleBeforePreview,
} from './scheduleLogic.ts';

const SAMPLE_SPRAY_POWDER: ProductRecord = {
  id: 'prod_1',
  name: 'Mancozeb 75% WP',
  doseValue: 500,
  formulation: 'Powder',
  information: 'Preventive fungicide',
  category: 'Spray',
  createdAt: 1000,
  updatedAt: 1000,
};

const SAMPLE_DRIP_LIQUID: ProductRecord = {
  id: 'prod_2',
  name: 'Humic Gold Liquid',
  doseValue: 2000,
  formulation: 'Liquid',
  information: 'Root booster',
  category: 'Drip',
  createdAt: 2000,
  updatedAt: 2000,
};

const SAMPLE_UNCATEGORIZED: ProductRecord = {
  id: 'prod_old',
  name: 'Legacy Copper',
  doseValue: 500,
  formulation: 'Powder',
  information: 'No category yet',
  createdAt: 500,
  updatedAt: 500,
};

const SAMPLE_BASAL: ProductRecord = {
  id: 'basal_1',
  name: 'Neem Cake Organic',
  doseValue: 1500,
  formulation: 'Powder',
  information: 'Soil application',
  createdAt: 3000,
  updatedAt: 3000,
};

test('formatCalendarDateForInput formats ISO date cleanly', () => {
  assert.equal(formatCalendarDateForInput('2026-12-20'), '20 Dec 2026');
  assert.equal(formatCalendarDateForInput('custom text'), 'custom text');
});

test('strict category filtering isolates Spray, Drip, and Basal Dose completely even during search', () => {
  const products = [SAMPLE_SPRAY_POWDER, SAMPLE_DRIP_LIQUID, SAMPLE_UNCATEGORIZED];
  const basals = [SAMPLE_BASAL];

  assert.deepEqual(
    filterStrictCategoryProducts(products, basals, 'spray').map((p) => p.id),
    ['prod_1']
  );
  assert.deepEqual(
    filterStrictCategoryProducts(products, basals, 'drip').map((p) => p.id),
    ['prod_2']
  );
  assert.deepEqual(
    filterStrictCategoryProducts(products, basals, 'basal').map((p) => p.id),
    ['basal_1']
  );

  // Searching "Humic" inside Spray schedule returns 0 results (Drip product never leaks into Spray)
  assert.equal(
    searchAndSortScheduleProducts(products, basals, 'spray', 'Humic', 'az').length,
    0
  );
  // Searching "Neem" inside Drip schedule returns 0 results
  assert.equal(
    searchAndSortScheduleProducts(products, basals, 'drip', 'Neem', 'az').length,
    0
  );
  // Searching "Neem" inside Basal Dose schedule finds Basal Dose
  assert.deepEqual(
    searchAndSortScheduleProducts(products, basals, 'basal', 'Neem', 'az').map((p) => p.id),
    ['basal_1']
  );
  assert.equal(formatPickerProductLabel(SAMPLE_SPRAY_POWDER), 'Mancozeb 75% WP - 500 GM');
});

test('validateScheduleBeforePreview requires both farmerName and category', () => {
  let draft = createInitialScheduleDraft('date_1');
  assert.equal(validateScheduleBeforePreview(draft).ok, false);

  draft = {...draft, farmerName: 'Ramesh Patil'};
  assert.equal(validateScheduleBeforePreview(draft).ok, false);

  draft = createInitialScheduleDraft('date_1', 'spray');
  assert.equal(validateScheduleBeforePreview(draft).ok, false);

  draft = {...draft, farmerName: 'Ramesh Patil'};
  assert.equal(validateScheduleBeforePreview(draft).ok, true);
});

test('switching category detects progress and clears previous category selections completely', () => {
  let draft = createInitialScheduleDraft('date_1', 'spray');
  draft.farmerName = 'Ganesh Patil';
  assert.equal(hasScheduleCategoryProgress(draft), false);

  draft = updateDateBlockText(draft, 'date_1', '20 Dec 2026');
  draft = addProductToDateBlock(draft, 'date_1', 'spray', SAMPLE_SPRAY_POWDER, 'line_1');
  assert.equal(hasScheduleCategoryProgress(draft), true);

  const switched = switchScheduleCategoryAndClear(draft, 'drip', 'date_fresh');
  assert.equal(switched.category, 'drip');
  assert.equal(switched.farmerName, 'Ganesh Patil');
  assert.equal(switched.dates.length, 1);
  assert.equal(switched.dates[0].dateText, '');
  assert.equal(switched.dates[0].sprayProducts.length, 0);
  assert.equal(switched.dates[0].dripProducts.length, 0);
  assert.equal(switched.dates[0].basalProducts.length, 0);
});

test('multi-date Spray, Drip, and Basal date-wise selection tracks totals accurately', () => {
  let draft = createInitialScheduleDraft('date_1', 'spray');
  draft = updateDateBlockText(draft, 'date_1', '20 Dec 2026');
  draft = addProductToDateBlock(draft, 'date_1', 'spray', SAMPLE_SPRAY_POWDER, 'line_1');
  draft = addNextDateBlock(draft, 'date_2');
  draft = updateDateBlockText(draft, 'date_2', '27 Dec 2026');
  draft = addProductToDateBlock(draft, 'date_2', 'spray', SAMPLE_SPRAY_POWDER, 'line_2');
  draft = addProductToDateBlock(draft, 'date_2', 'basal', SAMPLE_BASAL, 'line_b1');

  const summary = getScheduleSummary(draft);
  assert.deepEqual(summary, {
    totalDates: 2,
    sprayCount: 2,
    basalCount: 1,
    dripCount: 0,
  });
});

test('temporary dose edit updates farmer schedule smart unit without mutating original ProductRecord', () => {
  const originalSnapshot = structuredClone(SAMPLE_SPRAY_POWDER);
  let draft = createInitialScheduleDraft('date_1', 'spray');
  draft = addProductToDateBlock(draft, 'date_1', 'spray', SAMPLE_SPRAY_POWDER, 'line_1');

  draft = updateLineTemporaryDose(
    draft,
    {kind: 'date', dateId: 'date_1', channel: 'spray'},
    'line_1',
    '1500'
  );

  const line = draft.dates[0].sprayProducts[0];
  assert.equal(line.doseValue, 1500);
  assert.equal(getLineDisplayDose(line), '1.5 KG');
  assert.equal(line.originalDoseValue, 500);
  assert.equal(isLineDoseModified(line), true);
  assert.deepEqual(SAMPLE_SPRAY_POWDER, originalSnapshot);

  draft = resetLineDoseToOriginal(draft, {kind: 'date', dateId: 'date_1', channel: 'spray'}, 'line_1');
  const resetLine = draft.dates[0].sprayProducts[0];
  assert.equal(resetLine.doseValue, 500);
  assert.equal(getLineDisplayDose(resetLine), '500 GM');
  assert.equal(isLineDoseModified(resetLine), false);
});

test('removeLineFromDraft and removeDateBlock remove targeted items safely', () => {
  let draft = createInitialScheduleDraft('date_1', 'basal');
  draft = addNextDateBlock(draft, 'date_2');
  draft = addBasalToDraft(draft, SAMPLE_BASAL, 'line_b1');
  draft = removeLineFromDraft(draft, {kind: 'basal'}, 'line_b1');
  assert.equal(draft.basalDoses.length, 0);

  draft = removeDateBlock(draft, 'date_2');
  assert.equal(draft.dates.length, 1);
  draft = removeDateBlock(draft, 'date_1');
  assert.equal(draft.dates.length, 1);
});
