import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isShareCancelledError,
  shareOrDownloadFile,
  type ExportPlatformAdapter,
} from './exportFile';

test('isShareCancelledError detects Web AbortError and Capacitor Share cancel messages without swallowing real errors', () => {
  const abortErr = new Error('Share aborted');
  abortErr.name = 'AbortError';
  assert.equal(isShareCancelledError(abortErr), true);
  assert.equal(isShareCancelledError(new Error('Share canceled')), true);
  assert.equal(isShareCancelledError(new Error('User cancelled share sheet')), true);
  assert.equal(isShareCancelledError('Share dismissed'), true);

  assert.equal(isShareCancelledError(new Error('Permission denied')), false);
  assert.equal(isShareCancelledError(new Error('Disk full')), false);
  assert.equal(isShareCancelledError(null), false);
});

test('shareOrDownloadFile writes PNG data URL to Cache and opens Android Share Sheet on native APK for both share and download modes', async () => {
  const writes: Array<{fileName: string; base64Data: string}> = [];
  const shares: Array<{title?: string; text?: string; files: string[]}> = [];

  const adapter: ExportPlatformAdapter = {
    isNativePlatform: () => true,
    writeCacheFile: async (fileName, base64Data) => {
      writes.push({fileName, base64Data});
      return {uri: `file:///data/user/0/com.siddhivinayak.agriconsultancy/cache/${fileName}`};
    },
    nativeShare: async (opts) => {
      shares.push({title: opts.title, text: opts.text, files: opts.files});
    },
  };

  const samplePngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const resShare = await shareOrDownloadFile(
    'रमेश_पाटील_18Dec2026.png',
    samplePngDataUrl,
    'image/png',
    {
      mode: 'share',
      title: 'रमेश_पाटील_18Dec2026.png',
      text: 'रमेश पाटील A4 Schedule',
      platformOverride: adapter,
    }
  );
  assert.deepEqual(resShare, {outcome: 'shared'});

  const resDownload = await shareOrDownloadFile(
    'रमेश_पाटील_18Dec2026.png',
    samplePngDataUrl,
    'image/png',
    {
      mode: 'download',
      title: 'रमेश_पाटील_18Dec2026.png',
      text: 'रमेश पाटील A4 Schedule',
      platformOverride: adapter,
    }
  );
  assert.deepEqual(resDownload, {outcome: 'shared'});

  assert.equal(writes.length, 2);
  assert.equal(writes[0].fileName, 'रमेश_पाटील_18Dec2026.png');
  assert.equal(writes[0].base64Data.startsWith('iVBORw0KGgo'), true);
  assert.equal(shares.length, 2);
  assert.deepEqual(shares[1].files, [
    'file:///data/user/0/com.siddhivinayak.agriconsultancy/cache/रमेश_पाटील_18Dec2026.png',
  ]);
});

test('shareOrDownloadFile encodes UTF-8 JSON Backup Blob cleanly for native APK export', async () => {
  const writes: Array<{fileName: string; base64Data: string}> = [];
  const shares: Array<{title?: string; text?: string; files: string[]}> = [];

  const jsonText = JSON.stringify({
    schema: 'siddhivinayak-agri-backup',
    version: 1,
    farmer: 'रमेश पाटील',
  });
  const backupBlob = new Blob([jsonText], {type: 'application/json'});

  const adapter: ExportPlatformAdapter = {
    isNativePlatform: () => true,
    writeCacheFile: async (fileName, base64Data) => {
      writes.push({fileName, base64Data});
      return {uri: `file:///cache/${fileName}`};
    },
    nativeShare: async (opts) => {
      shares.push({title: opts.title, text: opts.text, files: opts.files});
    },
  };

  const result = await shareOrDownloadFile(
    'siddhivinayak-backup-2026-12-18.json',
    backupBlob,
    'application/json',
    {
      mode: 'download',
      title: 'siddhivinayak-backup-2026-12-18.json',
      text: 'Siddhivinayak Agri Consultancy Backup',
      platformOverride: adapter,
    }
  );

  assert.deepEqual(result, {outcome: 'shared'});
  assert.equal(writes.length, 1);
  assert.equal(writes[0].fileName, 'siddhivinayak-backup-2026-12-18.json');
  const roundTripJson = Buffer.from(writes[0].base64Data, 'base64').toString('utf8');
  assert.equal(roundTripJson, jsonText);
  assert.deepEqual(shares[0].files, ['file:///cache/siddhivinayak-backup-2026-12-18.json']);
});

test('shareOrDownloadFile handles native share cancellation quietly and surfaces real errors clearly', async () => {
  const cancelAdapter: ExportPlatformAdapter = {
    isNativePlatform: () => true,
    writeCacheFile: async (fileName) => ({uri: `file:///cache/${fileName}`}),
    nativeShare: async () => {
      throw new Error('Share canceled');
    },
  };

  const cancelRes = await shareOrDownloadFile('Schedule.png', 'aGVsbG8=', 'image/png', {
    mode: 'share',
    platformOverride: cancelAdapter,
  });
  assert.deepEqual(cancelRes, {outcome: 'cancelled'});

  const failWriteAdapter: ExportPlatformAdapter = {
    isNativePlatform: () => true,
    writeCacheFile: async () => {
      throw new Error('Permission denied on cache');
    },
    nativeShare: async () => {},
  };

  await assert.rejects(
    () =>
      shareOrDownloadFile('Schedule.png', 'aGVsbG8=', 'image/png', {
        mode: 'download',
        platformOverride: failWriteAdapter,
      }),
    /Could not prepare Schedule\.png on device storage: Permission denied on cache/
  );
});

test('shareOrDownloadFile preserves Web/PWA image-only share and blob download fallback', async () => {
  const webDownloads: string[] = [];
  const webSharePayloads: ShareData[] = [];

  const webAdapter: ExportPlatformAdapter = {
    isNativePlatform: () => false,
    writeCacheFile: async () => {
      throw new Error('Should not write native cache on web');
    },
    nativeShare: async () => {
      throw new Error('Should not call native share on web');
    },
    browserShare: async (payload) => {
      webSharePayloads.push(payload);
      return true;
    },
    browserDownload: (_blob, fileName) => {
      webDownloads.push(fileName);
    },
  };

  const blob = new Blob(['fake-png'], {type: 'image/png'});
  const shareRes = await shareOrDownloadFile('Ramesh_18Dec2026.png', blob, 'image/png', {
    mode: 'share',
    title: 'Ignored on Web',
    text: 'Ignored on Web',
    platformOverride: webAdapter,
  });
  assert.deepEqual(shareRes, {outcome: 'shared'});
  assert.deepEqual(Object.keys(webSharePayloads[0]), ['files']);

  const downloadRes = await shareOrDownloadFile('backup.json', blob, 'application/json', {
    mode: 'download',
    platformOverride: webAdapter,
  });
  assert.deepEqual(downloadRes, {outcome: 'downloaded'});
  assert.deepEqual(webDownloads, ['backup.json']);

  const fallbackAdapter: ExportPlatformAdapter = {
    ...webAdapter,
    browserShare: async () => false,
  };
  const fallbackRes = await shareOrDownloadFile('Fallback.png', blob, 'image/png', {
    mode: 'share',
    platformOverride: fallbackAdapter,
  });
  assert.deepEqual(fallbackRes, {outcome: 'downloaded-fallback'});
  assert.deepEqual(webDownloads, ['backup.json', 'Fallback.png']);
});
