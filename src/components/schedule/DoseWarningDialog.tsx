import React from 'react';
import {AlertCircle} from 'lucide-react';
import type {ScheduleDoseIssue} from '../../utils/scheduleLogic';

interface DoseWarningDialogProps {
  issues: readonly ScheduleDoseIssue[];
  onClose: () => void;
}

export const DoseWarningDialog: React.FC<DoseWarningDialogProps> = ({issues, onClose}) => {
  if (issues.length === 0) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="dose-warning-dialog-title"
      data-testid="dose-warning-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2118]/55 modal-safe"
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-[#5C0A1E] bg-[#FFF8EC] p-6 shadow-2xl">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#5C0A1E]" />
          <div className="min-w-0">
            <h3
              id="dose-warning-dialog-title"
              className="font-display text-lg font-bold text-[#5C0A1E]"
            >
              Product Dose Warning
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-[#2B2118]/80">
              All product doses must be greater than 0 before continuing:
            </p>
          </div>
        </div>

        <ul
          data-testid="dose-warning-list"
          className="mt-4 max-h-60 space-y-2 overflow-y-auto rounded-xl border border-[#E8D5A3] bg-[#FFFFFF] p-3 text-xs sm:text-sm font-semibold text-[#5C0A1E]"
        >
          {issues.map((issue, idx) => (
            <li
              key={`${issue.category}_${issue.dateLabel}_${issue.productName}_${idx}`}
              data-testid="dose-warning-item"
              className="rounded-lg bg-[#5C0A1E]/8 px-3 py-2 break-words"
            >
              {issue.message}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            data-testid="dose-warning-edit-button"
            onClick={onClose}
            className="min-h-[44px] w-full sm:w-auto rounded-xl bg-[#5C0A1E] px-5 py-2.5 text-sm font-bold text-[#FFF8EC] shadow-sm hover:bg-[#5C0A1E]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227]"
          >
            Please Edit First
          </button>
        </div>
      </div>
    </div>
  );
};
