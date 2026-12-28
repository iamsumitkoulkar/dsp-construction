import React, { useEffect } from 'react';
import { X, LogOut, CheckCircle2, AlertCircle } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  variant?: 'center' | 'sheet';
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  variant = 'center',
  maxWidthClass = 'max-w-md',
}) => {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  if (variant === 'sheet') {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px]">
        <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
        <div
          className={`relative z-10 w-full ${maxWidthClass} max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white shadow-sheet animate-sheet-up safe-bottom`}
          role="dialog"
          aria-modal="true"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-5 pb-3 pt-4 rounded-t-3xl">
            <div className="min-w-0">
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-gray-300 absolute left-1/2 -translate-x-1/2 top-2" />
              <h2 className="text-lg font-bold text-slate-900 truncate pt-1">{title}</h2>
              {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ml-3 rounded-full p-2 text-slate-400 hover:bg-gray-100 hover:text-slate-700 transition-colors"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="px-5 py-4">{children}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl animate-fade-scale`}
        role="dialog"
        aria-modal="true"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-gray-100 bg-white px-5 py-4 rounded-t-2xl">
          <div className="min-w-0 pr-2">
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-gray-100 hover:text-slate-700 transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};

interface SignOutConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

export const SignOutConfirmModal: React.FC<SignOutConfirmModalProps> = ({
  open,
  onClose,
  onConfirm,
}) => {
  const { t } = useSettings();
  return (
    <Modal open={open} onClose={onClose} title={t.signOutConfirmTitle} maxWidthClass="max-w-sm">
      <div className="flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <LogOut className="h-6 w-6" />
        </div>
        <p className="text-sm text-slate-600 mb-6">{t.signOutConfirmDesc}</p>
        <div className="grid w-full grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-gray-50 active:scale-[0.98] transition"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-700 active:scale-[0.98] transition"
          >
            {t.signOut}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export const Toast: React.FC<{ toast: ToastMessage | null; onDismiss: () => void }> = ({
  toast,
  onDismiss,
}) => {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 3200);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success';
  return (
    <div className="fixed top-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 animate-fade-scale no-print">
      <div
        className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
          isSuccess
            ? 'bg-emerald-600 text-white border-emerald-500'
            : 'bg-red-600 text-white border-red-500'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
        ) : (
          <AlertCircle className="h-4.5 w-4.5 shrink-0" />
        )}
        <span className="flex-1 leading-snug">{toast.text}</span>
        <button type="button" onClick={onDismiss} className="opacity-80 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
