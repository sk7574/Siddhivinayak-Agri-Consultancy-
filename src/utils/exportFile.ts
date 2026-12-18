import {Capacitor} from '@capacitor/core';
import {Directory, Filesystem} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';

export type ExportMode = 'share' | 'download';

export type ExportOutcome = 'shared' | 'downloaded' | 'downloaded-fallback' | 'cancelled';

export interface ExportPlatformAdapter {
  isNativePlatform: () => boolean;
  writeCacheFile: (fileName: string, base64Data: string) => Promise<{uri: string}>;
  nativeShare: (options: {
    title?: string;
    text?: string;
    files: string[];
    dialogTitle?: string;
  }) => Promise<void>;
  browserShare?: (payload: ShareData) => Promise<boolean>;
  browserDownload?: (blob: Blob, fileName: string) => void;
}

export interface ShareOrDownloadOptions {
  mode?: ExportMode;
  title?: string;
  text?: string;
  dialogTitle?: string;
  platformOverride?: ExportPlatformAdapter;
}

export function isShareCancelledError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === 'string') {
    return /\b(cancel|canceled|cancelled|dismissed|abort|aborted)\b/i.test(err);
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') return true;
    return /\b(cancel|canceled|cancelled|dismissed|abort|aborted)\b/i.test(err.message);
  }
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return /\b(cancel|canceled|cancelled|dismissed|abort|aborted)\b/i.test(err.message);
  }
  return false;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined' && typeof atob === 'undefined') {
    return new Uint8Array(Buffer.from(cleaned, 'base64'));
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Could not read file data for export.'));
        }
      };
      reader.onerror = () => reject(new Error('Could not read file data for export.'));
      reader.readAsDataURL(blob);
    });
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Could not encode file data for export.');
    }
    return dataUrl.slice(commaIdx + 1);
  }

  const buffer = await blob.arrayBuffer();
  return bytesToBase64(new Uint8Array(buffer));
}

async function normalizeExportInput(
  fileName: string,
  data: Blob | string,
  mimeType: string
): Promise<{base64Data: string; blob: Blob; file: File}> {
  if (typeof data !== 'string') {
    const normalizedMime = mimeType || data.type || 'application/octet-stream';
    const file =
      typeof File !== 'undefined' && data instanceof File && data.name === fileName
        ? data
        : typeof File !== 'undefined'
          ? new File([data], fileName, {type: normalizedMime})
          : (data as unknown as File);
    const base64Data = await blobToBase64(data);
    return {base64Data, blob: data, file};
  }

  if (data.startsWith('data:')) {
    const commaIdx = data.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Invalid file data URL for export.');
    }
    const header = data.slice(0, commaIdx);
    const payload = data.slice(commaIdx + 1);
    const mimeMatch = /data:([^;]+)/i.exec(header);
    const effectiveMime = mimeType || (mimeMatch ? mimeMatch[1] : 'application/octet-stream');

    let bytes: Uint8Array;
    let base64Data: string;
    if (header.includes(';base64')) {
      base64Data = payload.replace(/\s+/g, '');
      bytes = base64ToUint8Array(base64Data);
    } else {
      const decoded = decodeURIComponent(payload);
      bytes = new TextEncoder().encode(decoded);
      base64Data = bytesToBase64(bytes);
    }

    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([arrayBuffer], {type: effectiveMime});
    const file =
      typeof File !== 'undefined'
        ? new File([arrayBuffer], fileName, {type: effectiveMime})
        : (blob as unknown as File);
    return {base64Data, blob, file};
  }

  const effectiveMime = mimeType || 'application/octet-stream';
  const base64Data = data.replace(/\s+/g, '');
  const bytes = base64ToUint8Array(base64Data);
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {type: effectiveMime});
  const file =
    typeof File !== 'undefined'
      ? new File([arrayBuffer], fileName, {type: effectiveMime})
      : (blob as unknown as File);
  return {base64Data, blob, file};
}

export function triggerBrowserBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

const defaultPlatformAdapter: ExportPlatformAdapter = {
  isNativePlatform: () => Capacitor.isNativePlatform(),
  writeCacheFile: async (fileName: string, base64Data: string) => {
    const result = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });
    return {uri: result.uri};
  },
  nativeShare: async (shareOptions) => {
    await Share.share(shareOptions);
  },
  browserShare: async (payload: ShareData) => {
    const canShareFiles =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare(payload);

    if (!canShareFiles) {
      return false;
    }
    await navigator.share(payload);
    return true;
  },
  browserDownload: triggerBrowserBlobDownload,
};

export async function shareOrDownloadFile(
  fileName: string,
  data: Blob | string,
  mimeType: string,
  options: ShareOrDownloadOptions = {}
): Promise<{outcome: ExportOutcome}> {
  const mode: ExportMode = options.mode ?? 'share';
  const adapter = options.platformOverride ?? defaultPlatformAdapter;
  const normalized = await normalizeExportInput(fileName, data, mimeType);

  if (adapter.isNativePlatform()) {
    let written: {uri: string};
    try {
      written = await adapter.writeCacheFile(fileName, normalized.base64Data);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err ?? '');
      throw new Error(
        detail
          ? `Could not prepare ${fileName} on device storage: ${detail}`
          : `Could not prepare ${fileName} on device storage.`
      );
    }

    if (!written?.uri) {
      throw new Error(`Could not create local file URI for ${fileName}.`);
    }

    try {
      await adapter.nativeShare({
        title: options.title ?? fileName,
        text: options.text ?? fileName,
        files: [written.uri],
        dialogTitle: options.dialogTitle ?? options.title ?? fileName,
      });
      return {outcome: 'shared'};
    } catch (err) {
      if (isShareCancelledError(err)) {
        return {outcome: 'cancelled'};
      }
      const detail = err instanceof Error ? err.message : String(err ?? '');
      throw new Error(
        detail
          ? `Could not open Android share options for ${fileName}: ${detail}`
          : `Could not open Android share options for ${fileName}.`
      );
    }
  }

  // Web / PWA behavior preserved identically
  const runBrowserDownload = adapter.browserDownload ?? triggerBrowserBlobDownload;

  if (mode === 'download') {
    runBrowserDownload(normalized.blob, fileName);
    return {outcome: 'downloaded'};
  }

  // Strictly file-only Web Share payload (never include text, title, or url for WhatsApp Web compatibility)
  const sharePayload: ShareData = {files: [normalized.file]};
  const runBrowserShare = adapter.browserShare ?? defaultPlatformAdapter.browserShare!;
  try {
    const shared = await runBrowserShare(sharePayload);
    if (shared) {
      return {outcome: 'shared'};
    }
  } catch (err) {
    if (isShareCancelledError(err)) {
      return {outcome: 'cancelled'};
    }
    throw err;
  }

  runBrowserDownload(normalized.blob, fileName);
  return {outcome: 'downloaded-fallback'};
}
