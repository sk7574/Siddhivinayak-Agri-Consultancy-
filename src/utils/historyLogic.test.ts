import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeleteConfirmText,
  buildDeleteSuccessMessage,
  filterHistoryRecords,
  filterValidSelectedIds,
  formatHistoryDate,
  normalizeHistoryFarmerName,
  removeHistoryIds,
  toggleSelectAllHistory,
  toggleSelectedHistoryId,
  type HistoryRecord,
} from './historyLogic.ts';

const makeRecord = (id: string, farmerName: string): HistoryRecord => ({
  id,
  farmerName,
  sharedAt: 1700000000000,
  actionType: 'shared',
  fileName: `${id}.png`,
  imageDataUrl: 'data:image/png;base64,AA==',
  thumbnailDataUrl: 'data:image/jpeg;base64,AA==',
  imageWidth: 2480,
  imageHeight: 3508,
  dateCount: 2,
});

test('normalizeHistoryFarmerName trims or falls back cleanly', () => {
  assert.equal(normalizeHistoryFarmerName('  Suresh Patil  '), 'Suresh Patil');
  assert.equal(normalizeHistoryFarmerName('   '), 'Unnamed Farmer');
});

test('toggleSelectedHistoryId and toggleSelectAllHistory manage selections cleanly', () => {
  const items = [makeRecord('h1', 'Farmer A'), makeRecord('h2', 'Farmer B'), makeRecord('h3', 'Farmer C')];

  let selected: string[] = [];
  selected = toggleSelectedHistoryId(selected, 'h1');
  selected = toggleSelectedHistoryId(selected, 'h3');
  assert.deepEqual(selected, ['h1', 'h3']);

  selected = toggleSelectedHistoryId(selected, 'h1');
  assert.deepEqual(selected, ['h3']);

  selected = toggleSelectAllHistory(items, false);
  assert.deepEqual(selected, ['h1', 'h2', 'h3']);

  selected = toggleSelectAllHistory(items, true);
  assert.deepEqual(selected, []);
});

test('removeHistoryIds supports single and multi-delete and filterValidSelectedIds prunes deleted IDs', () => {
  const items = [makeRecord('h1', 'A'), makeRecord('h2', 'B'), makeRecord('h3', 'C')];

  const afterSingle = removeHistoryIds(items, ['h2']);
  assert.deepEqual(afterSingle.map((i) => i.id), ['h1', 'h3']);

  const afterMulti = removeHistoryIds(items, ['h1', 'h3']);
  assert.deepEqual(afterMulti.map((i) => i.id), ['h2']);

  assert.deepEqual(filterValidSelectedIds(['h1', 'h2', 'h3'], afterMulti), ['h2']);
});

test('formatHistoryDate, buildDeleteConfirmText, and buildDeleteSuccessMessage format readable labels', () => {
  const formatted = formatHistoryDate(new Date(2026, 11, 17, 14, 5).getTime());
  assert.equal(formatted, '17 Dec 2026, 2:05 PM');

  assert.equal(
    buildDeleteConfirmText(1, 'Ramesh Patil'),
    'Delete saved schedule for "Ramesh Patil" from History?'
  );
  assert.equal(buildDeleteConfirmText(3), 'Delete 3 saved schedules from History?');
  assert.equal(buildDeleteSuccessMessage(1), 'History deleted');
  assert.equal(buildDeleteSuccessMessage(3), '3 histories deleted');
});

test('filterHistoryRecords filters by farmer name, Marathi name, category, and dates and restores all when cleared', () => {
  const r1: HistoryRecord = {
    ...makeRecord('h1', 'Ramesh Patil'),
    sharedAt: new Date(2026, 11, 18, 10, 30).getTime(),
    category: 'spray',
    categories: ['spray', 'basal'],
    scheduleDates: ['20 Jun 2026'],
    categoryDates: [
      {category: 'spray', date: '20 Jun 2026'},
      {category: 'basal', date: '22 Jun 2026'},
    ],
  };
  const r2: HistoryRecord = {
    ...makeRecord('h2', 'रमेश पाटील'),
    sharedAt: new Date(2026, 5, 5, 9, 15).getTime(),
    category: 'drip',
    categories: ['drip'],
    scheduleDates: ['09 Jul 2026'],
    categoryDates: [{category: 'drip', date: '09 Jul 2026'}],
  };
  const list = [r1, r2];

  // Empty/whitespace returns all records
  assert.deepEqual(filterHistoryRecords(list, '').map((i) => i.id), ['h1', 'h2']);
  assert.deepEqual(filterHistoryRecords(list, '   ').map((i) => i.id), ['h1', 'h2']);

  // Farmer name (English & Marathi)
  assert.deepEqual(filterHistoryRecords(list, 'ramesh').map((i) => i.id), ['h1']);
  assert.deepEqual(filterHistoryRecords(list, 'रमेश').map((i) => i.id), ['h2']);

  // Category matching (Spray, Basal Dose, Drip)
  assert.deepEqual(filterHistoryRecords(list, 'Spray').map((i) => i.id), ['h1']);
  assert.deepEqual(filterHistoryRecords(list, 'basal dose').map((i) => i.id), ['h1']);
  assert.deepEqual(filterHistoryRecords(list, 'drip').map((i) => i.id), ['h2']);

  // Schedule date & shared date matching (named & numeric DD/MM/YYYY)
  assert.deepEqual(filterHistoryRecords(list, '22 Jun').map((i) => i.id), ['h1']);
  assert.deepEqual(filterHistoryRecords(list, '20/06/2026').map((i) => i.id), ['h1']);
  assert.deepEqual(filterHistoryRecords(list, '18 Dec 2026').map((i) => i.id), ['h1']);
  assert.deepEqual(filterHistoryRecords(list, '09 Jul').map((i) => i.id), ['h2']);
  assert.deepEqual(filterHistoryRecords(list, '05/06/2026').map((i) => i.id), ['h2']);
});

