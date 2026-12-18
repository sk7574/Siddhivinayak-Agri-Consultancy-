import React, {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2} from 'lucide-react';
import {subscribeToasts, type ToastItem} from '../utils/toast';

export const ToastHost: React.FC = () => {
  const [toast, setToast] = useState<ToastItem | null>(null);

  useEffect(() => {
    return subscribeToasts(setToast);
  }, []);

  if (!toast) return null;

  const isError = toast.variant === 'error';

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+var(--safe-bottom))] md:bottom-[calc(1.5rem+var(--safe-bottom))] z-[90] flex justify-center pl-[max(1rem,var(--safe-left))] pr-[max(1rem,var(--safe-right))]"
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div
        role={isError ? 'alert' : 'status'}
        data-testid="app-toast"
        data-toast-id={toast.id}
        data-toast-variant={toast.variant}
        className={`pointer-events-none flex max-w-md items-center gap-2.5 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold shadow-2xl transition-opacity ${
          isError
            ? 'border-[#E8D5A3]/80 bg-[#5C0A1E] text-[#FFF8EC]'
            : 'border-[#C9A227]/80 bg-[#0B3D2E] text-[#FFF8EC]'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-[#E8D5A3]" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E8D5A3]" aria-hidden="true" />
        )}
        <span className="min-w-0 break-words leading-snug">{toast.message}</span>
      </div>
    </div>
  );
};
