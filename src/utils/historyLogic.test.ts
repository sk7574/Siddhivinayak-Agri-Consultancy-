import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeleteConfirmText,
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

test('formatHistoryDate and buildDeleteConfirmText format readable labels', () => {
  const formatted = formatHistoryDate(new Date(2026, 11, 17, 14, 5).getTime());
  assert.equal(formatted, '17 Dec 2026, 2:05 PM');

  assert.equal(
    buildDeleteConfirmText(1, 'Ramesh Patil'),
    'Delete saved schedule for "Ramesh Patil" from History?'
  );
  assert.equal(buildDeleteConfirmText(3), 'Delete 3 selected schedules from History?');
});
