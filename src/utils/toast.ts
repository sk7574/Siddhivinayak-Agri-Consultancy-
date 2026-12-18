export type ToastVariant = 'success' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

export const TOAST_DURATION_MS = 2500;

export const SCHEDULE_SHARE_TOAST = 'Schedule file Successful ✓';
export const BACKUP_EXPORT_TOAST = 'Backup export Successful ✓';
export const BACKUP_IMPORT_TOAST = 'Backup import Successful ✓';
export const SETTINGS_SAVE_TOAST = 'Setting save Successful ✓';

export function formatProductAddToast(name?: string): string {
  const clean = name?.trim() ?? '';
  return clean ? `${clean} — Product Add Successful ✓` : 'Product Add Successful ✓';
}

export function formatProductUpdateToast(name?: string): string {
  const clean = name?.trim() ?? '';
  return clean ? `${clean} — Product update Successful ✓` : 'Product update Successful ✓';
}

export function formatProductDeleteToast(name?: string): string {
  const clean = name?.trim() ?? '';
  return clean ? `${clean} — Product delete Successful✓` : 'Product delete Successful✓';
}

export function formatScheduleSaveToast(categoryLabel?: string): string {
  const clean = categoryLabel?.trim() ?? '';
  return clean ? `${clean} — Schedule save Successful ✓` : 'Schedule save Successful ✓';
}

export function formatHistoryDeleteToast(count: number): string {
  return count <= 1
    ? 'History delete Successful ✓'
    : `${count} history delete Successful ✓`;
}

export function formatDownloadToast(fileName?: string): string {
  const clean = fileName?.trim() ?? '';
  return clean ? `${clean} — Download Successful ✓` : 'Download Successful ✓';
}

type ToastListener = (toast: ToastItem | null) => void;

export function createToastController(durationMs = TOAST_DURATION_MS) {
  let current: ToastItem | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let nextId = 1;
  const listeners = new Set<ToastListener>();

  const notify = () => {
    for (const listener of listeners) {
      listener(current);
    }
  };

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const dismiss = () => {
    clearTimer();
    if (current !== null) {
      current = null;
      notify();
    }
  };

  const show = (message: string, variant: ToastVariant): ToastItem => {
    clearTimer();
    const item: ToastItem = {
      id: nextId++,
      message,
      variant,
    };
    current = item;
    notify();
    timer = setTimeout(() => {
      if (current?.id === item.id) {
        current = null;
        timer = null;
        notify();
      }
    }, durationMs);
    return item;
  };

  const subscribe = (listener: ToastListener): (() => void) => {
    listeners.add(listener);
    listener(current);
    return () => {
      listeners.delete(listener);
    };
  };

  return {
    show,
    dismiss,
    subscribe,
    getCurrent: () => current,
  };
}

const sharedToastController = createToastController(TOAST_DURATION_MS);

export function showSuccessToast(message: string): ToastItem {
  return sharedToastController.show(message, 'success');
}

export function showErrorToast(message: string): ToastItem {
  return sharedToastController.show(message, 'error');
}

export function dismissActiveToast(): void {
  sharedToastController.dismiss();
}

export function subscribeToasts(listener: ToastListener): () => void {
  return sharedToastController.subscribe(listener);
}
