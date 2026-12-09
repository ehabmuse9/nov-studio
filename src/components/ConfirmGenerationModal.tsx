import React from "react";
import { AlertTriangle, Check, X } from "lucide-react";

export interface PendingPaidAction {
  title: string;
  provider: string;
  model: string;
  estimatedCreditsText: string;
  details: string;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmGenerationModalProps {
  pending: PendingPaidAction | null;
  busy?: boolean;
  onClose: () => void;
}

export const ConfirmGenerationModal: React.FC<ConfirmGenerationModalProps> = ({
  pending,
  busy,
  onClose,
}) => {
  if (!pending) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-paid-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#2A3244] bg-[#12161E] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#D99B38] shrink-0" aria-hidden="true" />
            <h2 id="confirm-paid-title" className="text-lg font-bold text-[#EDF0F5]">
              {pending.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التأكيد"
            className="rounded-lg p-1.5 text-[#9AA4B8] hover:bg-[#1A202C] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-[#CBD3E1]">
          <div className="grid grid-cols-2 gap-3 border-b border-[#1F2532] pb-3">
            <div>
              <div className="text-xs text-[#8892A6]">المزود (Provider)</div>
              <div className="mt-0.5 font-medium text-[#EDF0F5]">{pending.provider}</div>
            </div>
            <div>
              <div className="text-xs text-[#8892A6]">النموذج (Model)</div>
              <div className="mt-0.5 font-mono text-xs text-[#EDF0F5]">{pending.model}</div>
            </div>
          </div>

          <div className="border-b border-[#1F2532] pb-3">
            <div className="text-xs text-[#8892A6]">التقدير المالي / الرصيد المتوقع</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#D99B38] tabular-nums">
              {pending.estimatedCreditsText}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#8892A6]">تفاصيل العملية</div>
            <p className="mt-1 leading-relaxed text-[#B6C0D2]">{pending.details}</p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-[#2A3244] px-4 py-2 text-sm font-medium text-[#CBD3E1] hover:bg-[#1B212E] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => pending.onConfirm()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D99B38] px-4 py-2 text-sm font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "جارٍ التنفيذ..." : "موافقة وتنفيذ التوليد"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
