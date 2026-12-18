import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKUP_REMINDER_MS,
  BACKUP_SCHEMA_ID,
  buildBackupFilename,
  getDaysSinceTimestamp,
  parseAndValidateBackupJson,
  serializeBackupPayload,
  shouldShowBackupReminder,
  type AppBackupPayload,
} from './backupLogic.ts';

test('serializeBackupPayload and parseAndValidateBackupJson round-trip all data cleanly', () => {
  const sample: AppBackupPayload = {
    schema: BACKUP_SCHEMA_ID,
    version: 1,
    exportedAt: 1700000000000,
    lastBackupAt: 1700000000000,
    authAccount: {
      username: 'siddhi',
      passwordHash: 'hash123',
      createdAt: 1699000000000,
    },
    products: [
      {
        id: 'prod_1',
        name: 'Copper Oxychloride 50% WP',
        doseValue: 500,
        formulation: 'Powder',
        information: 'Fungicide',
        createdAt: 1699100000000,
        updatedAt: 1699100000000,
      },
    ],
    basalDoses: [
      {
        id: 'basal_1',
        name: 'Neem Cake',
        doseValue: 2000,
        formulation: 'Powder',
        information: 'Basal',
        createdAt: 1699200000000,
        updatedAt: 1699200000000,
      },
    ],
    template: {
      id: 'active_a4_template',
      fileName: 'letterhead.png',
      mimeType: 'image/png',
      dataUrl: 'data:image/png;base64,AA==',
      width: 840,
      height: 1188,
      headerTopPercent: 22,
      updatedAt: 1699300000000,
    },
    history: [
      {
        id: 'hist_1',
        farmerName: 'Ramesh Patil',
        sharedAt: 1699400000000,
        actionType: 'shared',
        fileName: 'schedule.png',
        imageDataUrl: 'data:image/png;base64,BB==',
        thumbnailDataUrl: 'data:image/jpeg;base64,CC==',
        imageWidth: 2480,
        imageHeight: 3508,
        dateCount: 2,
      },
    ],
  };

  const json = serializeBackupPayload(sample);
  const parsed = parseAndValidateBackupJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.payload, sample);
  }
});

test('parseAndValidateBackupJson rejects invalid JSON and wrong schema', () => {
  const badJson = parseAndValidateBackupJson('{not json');
  assert.equal(badJson.ok, false);

  const wrongSchema = parseAndValidateBackupJson(JSON.stringify({schema: 'other', version: 1}));
  assert.equal(wrongSchema.ok, false);
});

test('shouldShowBackupReminder triggers at >= 7 days and resets after backup', () => {
  const now = 1700000000000;
  const sixDaysAgo = now - (BACKUP_REMINDER_MS - 60_000);
  const sevenDaysAgo = now - BACKUP_REMINDER_MS;

  assert.equal(shouldShowBackupReminder(sixDaysAgo, null, now), false);
  assert.equal(shouldShowBackupReminder(sevenDaysAgo, null, now), true);

  // Never backed up yet, account created 7 days ago -> triggers
  assert.equal(shouldShowBackupReminder(null, sevenDaysAgo, now), true);
  // Never backed up yet, account created today -> does not trigger
  assert.equal(shouldShowBackupReminder(null, now, now), false);

  // After export resets lastBackupAt to now -> no longer reminds
  assert.equal(shouldShowBackupReminder(now, sevenDaysAgo, now), false);
  assert.equal(getDaysSinceTimestamp(sevenDaysAgo, now), 7);
});

test('buildBackupFilename formats date cleanly', () => {
  const ts = new Date(2026, 11, 17, 10, 0, 0).getTime();
  assert.equal(buildBackupFilename(ts), 'siddhivinayak-backup-2026-12-17.json');
});
