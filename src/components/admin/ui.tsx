"use client";

import { useEffect, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Inbox, Loader2, RefreshCw, X } from "lucide-react";

export const inputClass =
  "w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 disabled:bg-slate-100";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50",
  secondary:
    "inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors disabled:opacity-50",
  danger:
    "inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50",
  icon: "inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-40",
  wa: "inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-xs font-bold transition-colors",
};

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-bold text-slate-700">
        {label} {required && <span className="text-rose-600">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  testId,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testId?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6"
      data-testid={testId}
    >
      <div className="bg-white w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} className={btn.icon} aria-label="Tutup" data-testid="modal-close-button">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 sm:px-6 py-5 overflow-y-auto space-y-4">{children}</div>
        {footer && (
          <div className="px-5 sm:px-6 py-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  warning,
  confirmLabel = "Ya, Hapus",
  loading,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: ReactNode;
  warning?: string | null;
  confirmLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      testId="confirm-dialog"
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onCancel} disabled={loading} data-testid="confirm-cancel-button">
            {warning ? "Tutup" : "Batal"}
          </button>
          {!warning && (
            <button type="button" className={btn.danger} onClick={onConfirm} disabled={loading} data-testid="confirm-submit-button">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {confirmLabel}
            </button>
          )}
        </>
      }
    >
      <div className="text-sm text-slate-700">{message}</div>
      {warning ? (
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 p-3 rounded-xl flex gap-2" data-testid="confirm-warning">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-600" />
          <span>{warning}</span>
        </p>
      ) : (
        <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl">Tindakan ini permanen dan tidak dapat dibatalkan.</p>
      )}
    </Modal>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="text-sm text-rose-800 bg-rose-50 border border-rose-200 p-3 rounded-xl flex gap-2" data-testid="form-error">
      <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
      <span>{message}</span>
    </p>
  );
}

export function StateBlock({
  loading,
  error,
  empty,
  emptyTitle,
  emptyText,
  onRetry,
  children,
}: {
  loading: boolean;
  error: string | null;
  empty: boolean;
  emptyTitle: string;
  emptyText: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (loading && empty) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center border border-slate-200" data-testid="state-loading">
        <Loader2 className="w-8 h-8 text-brand-600 animate-spin mx-auto" />
        <p className="text-sm text-slate-500 mt-3">Memuat data...</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center border border-rose-200 space-y-3" data-testid="state-error">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <p className="text-sm text-rose-800">{error}</p>
        <button type="button" onClick={onRetry} className={btn.secondary} data-testid="state-retry-button">
          <RefreshCw className="w-4 h-4" /> Coba Lagi
        </button>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center border border-dashed border-slate-300" data-testid="state-empty">
        <Inbox className="w-10 h-10 text-slate-300 mx-auto" />
        <h3 className="text-base font-bold text-slate-800 mt-2">{emptyTitle}</h3>
        <p className="text-sm text-slate-500 mt-1">{emptyText}</p>
      </div>
    );
  }
  return <>{children}</>;
}

export type ToastState = { type: "success" | "error"; message: string } | null;

export function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [toast, onClose]);
  if (!toast) return null;
  const ok = toast.type === "success";
  return (
    <div className="fixed z-[45] top-[13.5rem] inset-x-4 sm:inset-x-auto sm:right-6 sm:max-w-md" role="status" data-testid="toast">
      <div
        className={`flex items-start gap-3 p-4 rounded-2xl shadow-xl border text-sm font-semibold ${
          ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-rose-50 border-rose-200 text-rose-900"
        }`}
      >
        {ok ? <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />}
        <span className="flex-1" data-testid="toast-message">{toast.message}</span>
        <button type="button" onClick={onClose} aria-label="Tutup notifikasi" className="text-slate-500 hover:text-slate-800">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

const BADGE_TONES: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  paused: "bg-amber-100 text-amber-800",
  graduated: "bg-brand-100 text-brand-800",
  inactive: "bg-slate-200 text-slate-700",
  on: "bg-emerald-100 text-emerald-800",
  off: "bg-slate-200 text-slate-600",
  program: "bg-cyan-50 text-cyan-600 border border-cyan-400/40",
  Baby: "bg-purple-100 text-purple-800",
  Kids: "bg-blue-100 text-blue-800",
  Youth: "bg-indigo-100 text-indigo-800",
  Adult: "bg-teal-100 text-teal-800",
  baby: "bg-purple-100 text-purple-800",
  kids: "bg-blue-100 text-blue-800",
  youth: "bg-indigo-100 text-indigo-800",
  adult: "bg-teal-100 text-teal-800",
};

export function Badge({ tone, children, testId }: { tone: string; children: ReactNode; testId?: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${BADGE_TONES[tone] || BADGE_TONES.inactive}`} data-testid={testId}>
      {children}
    </span>
  );
}

export const STUDENT_STATUS_LABEL: Record<string, string> = {
  active: "Aktif",
  paused: "Cuti",
  graduated: "Lulus",
  inactive: "Nonaktif",
};

export const GENDER_LABEL: Record<string, string> = {
  male: "Laki-laki",
  female: "Perempuan",
  unspecified: "Belum diisi",
};
