"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from "lucide-react";

type ToastType = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warning" | "default";
}

interface UIFeedbackContextType {
  toast: {
    success: (message: string) => void;
    error: (message: string) => void;
    info: (message: string) => void;
    warning: (message: string) => void;
  };
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
}

const UIFeedbackContext = createContext<UIFeedbackContextType | undefined>(undefined);

export function UIFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { open: boolean }) | null>(
    null
  );
  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => removeToast(id), type === "error" ? 5000 : 3500);
    },
    [removeToast]
  );

  const toast = {
    success: useCallback((msg: string) => addToast(msg, "success"), [addToast]),
    error: useCallback((msg: string) => addToast(msg, "error"), [addToast]),
    info: useCallback((msg: string) => addToast(msg, "info"), [addToast]),
    warning: useCallback((msg: string) => addToast(msg, "warning"), [addToast]),
  };

  const confirm = useCallback((options: ConfirmOptions | string): Promise<boolean> => {
    const normalized: ConfirmOptions =
      typeof options === "string" ? { message: options } : options;

    // Resolve any stale pending dialog cleanly as false
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
    }

    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({
        open: true,
        title: normalized.title || "Please confirm",
        message: normalized.message,
        confirmLabel: normalized.confirmLabel || "Confirm",
        cancelLabel: normalized.cancelLabel || "Cancel",
        tone: normalized.tone || "default",
      });
    });
  }, []);

  const closeConfirm = useCallback((accepted: boolean) => {
    setConfirmState(null);
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    resolver?.(accepted);
  }, []);

  // Keyboard Escape + focus management for confirm dialog
  useEffect(() => {
    if (!confirmState?.open) return;

    requestAnimationFrame(() => confirmBtnRef.current?.focus());

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeConfirm(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [confirmState, closeConfirm]);

  const tone = confirmState?.tone || "default";

  return (
    <UIFeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 left-4 sm:left-auto z-[100] flex flex-col gap-2.5 sm:w-full sm:max-w-sm pointer-events-none"
      >
        {toasts.map((item) => {
          const styles =
            item.type === "success"
              ? "bg-white border-emerald-200 text-stone-900"
              : item.type === "error"
              ? "bg-white border-red-200 text-stone-900"
              : item.type === "warning"
              ? "bg-white border-amber-200 text-stone-900"
              : "bg-white border-stone-200 text-stone-900";

          const iconWrap =
            item.type === "success"
              ? "bg-emerald-50 text-emerald-600"
              : item.type === "error"
              ? "bg-red-50 text-red-600"
              : item.type === "warning"
              ? "bg-amber-50 text-amber-600"
              : "bg-brand-50 text-brand-600";

          const Icon =
            item.type === "success"
              ? CheckCircle2
              : item.type === "error"
              ? AlertCircle
              : item.type === "warning"
              ? AlertTriangle
              : Info;

          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border shadow-floating toast-enter ${styles}`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconWrap}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <p className="flex-1 text-xs font-semibold leading-relaxed pt-1">{item.message}</p>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirm Dialog */}
      {confirmState?.open && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-[2px]"
          onClick={() => closeConfirm(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-stone-200 shadow-floating overflow-hidden dropdown-enter"
          >
            <div className="p-5 flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  tone === "danger"
                    ? "bg-red-50 text-red-600"
                    : tone === "warning"
                    ? "bg-amber-50 text-amber-600"
                    : "bg-brand-50 text-brand-600"
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3
                  id="confirm-dialog-title"
                  className="text-sm font-bold text-stone-900 leading-snug"
                >
                  {confirmState.title}
                </h3>
                <p
                  id="confirm-dialog-desc"
                  className="mt-1.5 text-xs text-stone-600 leading-relaxed"
                >
                  {confirmState.message}
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-stone-50/80 border-t border-stone-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-100 transition-colors"
              >
                {confirmState.cancelLabel}
              </button>
              <button
                ref={confirmBtnRef}
                type="button"
                onClick={() => closeConfirm(true)}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                  tone === "danger"
                    ? "bg-red-600 hover:bg-red-700 focus:ring-red-500"
                    : tone === "warning"
                    ? "bg-amber-600 hover:bg-amber-700 focus:ring-amber-500"
                    : "bg-brand-600 hover:bg-brand-700 focus:ring-brand-500"
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </UIFeedbackContext.Provider>
  );
}

export function useUIFeedback() {
  const ctx = useContext(UIFeedbackContext);
  if (!ctx) {
    throw new Error("useUIFeedback must be used within a UIFeedbackProvider");
  }
  return ctx;
}
