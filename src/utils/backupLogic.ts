import type {StoredAccount} from './authLogic';
import type {HistoryRecord} from './historyLogic';
import type {ProductRecord} from './productLogic';
import type {TemplateRecord} from './templateLogic';

export const BACKUP_SCHEMA_ID = 'siddhivinayak-agri-backup-v1' as const;
export const BACKUP_REMINDER_DAYS = 7;
export const BACKUP_REMINDER_MS = BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000;

export interface AppBackupPayload {
  schema: typeof BACKUP_SCHEMA_ID;
  version: 1;
  exportedAt: number;
  lastBackupAt: number;
  authAccount: StoredAccount | null;
  products: ProductRecord[];
  basalDoses: ProductRecord[];
  template: TemplateRecord | null;
  history: HistoryRecord[];
  scheduleFontPercent?: number;
  scheduleFontLocked?: boolean;
  scheduleStartPositionPercent?: number;
  scheduleStartPositionLocked?: boolean;
}

export function buildBackupFilename(now: number = Date.now()): string {
  const d = new Date(now);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `siddhivinayak-backup-${year}-${month}-${day}.json`;
}

export function serializeBackupPayload(payload: AppBackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseAndValidateBackupJson(
  rawText: string
): {ok: true; payload: AppBackupPayload} | {ok: false; error: string} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {ok: false, error: 'Selected file is not a valid JSON backup file.'};
  }

  if (!isObjectRecord(parsed)) {
    return {ok: false, error: 'Invalid backup file structure.'};
  }

  if (parsed.schema !== BACKUP_SCHEMA_ID || parsed.version !== 1) {
    return {
      ok: false,
      error: 'Unsupported backup file. Please choose a Siddhivinayak Agri Consultancy backup file.',
    };
  }

  if (
    !Array.isArray(parsed.products) ||
    !Array.isArray(parsed.basalDoses) ||
    !Array.isArray(parsed.history)
  ) {
    return {ok: false, error: 'Backup file is missing required data lists.'};
  }

  if (parsed.authAccount !== null && parsed.authAccount !== undefined) {
    if (
      !isObjectRecord(parsed.authAccount) ||
      typeof parsed.authAccount.username !== 'string' ||
      typeof parsed.authAccount.passwordHash !== 'string'
    ) {
      return {ok: false, error: 'Backup file contains invalid account information.'};
    }
  }

  if (parsed.template !== null && parsed.template !== undefined) {
    if (
      !isObjectRecord(parsed.template) ||
      typeof parsed.template.dataUrl !== 'string' ||
      typeof parsed.template.fileName !== 'string'
    ) {
      return {ok: false, error: 'Backup file contains an invalid template entry.'};
    }
  }

  const exportedAt =
    typeof parsed.exportedAt === 'number' && Number.isFinite(parsed.exportedAt)
      ? parsed.exportedAt
      : Date.now();
  const lastBackupAt =
    typeof parsed.lastBackupAt === 'number' && Number.isFinite(parsed.lastBackupAt)
      ? parsed.lastBackupAt
      : exportedAt;

  const scheduleFontPercent =
    typeof parsed.scheduleFontPercent === 'number' && Number.isFinite(parsed.scheduleFontPercent)
      ? parsed.scheduleFontPercent
      : undefined;
  const scheduleFontLocked =
    typeof parsed.scheduleFontLocked === 'boolean' ? parsed.scheduleFontLocked : undefined;
  const scheduleStartPositionPercent =
    typeof parsed.scheduleStartPositionPercent === 'number' &&
    Number.isFinite(parsed.scheduleStartPositionPercent)
      ? parsed.scheduleStartPositionPercent
      : undefined;
  const scheduleStartPositionLocked =
    typeof parsed.scheduleStartPositionLocked === 'boolean'
      ? parsed.scheduleStartPositionLocked
      : undefined;

  return {
    ok: true,
    payload: {
      schema: BACKUP_SCHEMA_ID,
      version: 1,
      exportedAt,
      lastBackupAt,
      authAccount: (parsed.authAccount as StoredAccount | null | undefined) ?? null,
      products: parsed.products as ProductRecord[],
      basalDoses: parsed.basalDoses as ProductRecord[],
      template: (parsed.template as TemplateRecord | null | undefined) ?? null,
      history: parsed.history as HistoryRecord[],
      ...(scheduleFontPercent !== undefined ? {scheduleFontPercent} : {}),
      ...(scheduleFontLocked !== undefined ? {scheduleFontLocked} : {}),
      ...(scheduleStartPositionPercent !== undefined ? {scheduleStartPositionPercent} : {}),
      ...(scheduleStartPositionLocked !== undefined ? {scheduleStartPositionLocked} : {}),
    },
  };
}

export function shouldShowBackupReminder(
  lastBackupAt: number | null,
  accountCreatedAt: number | null,
  now: number = Date.now()
): boolean {
  const reference = lastBackupAt ?? accountCreatedAt;
  if (reference === null || !Number.isFinite(reference)) {
    return false;
  }
  return now - reference >= BACKUP_REMINDER_MS;
}

export function getDaysSinceTimestamp(timestamp: number | null, now: number = Date.now()): number | null {
  if (timestamp === null || !Number.isFinite(timestamp)) return null;
  return Math.max(0, Math.floor((now - timestamp) / (24 * 60 * 60 * 1000)));
}
