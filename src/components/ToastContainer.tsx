import React from 'react';
import { Award, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { ToastMessage } from '../types/study';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
  onUndoDelete: (toast: ToastMessage) => void;
}

const CONFETTI_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
];

const DEFAULT_TOAST_DURATION_MS = 6500;

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
  onUndoDelete,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print fixed right-4 bottom-20 left-4 z-50 flex flex-col items-end gap-2 sm:left-auto sm:w-96 md:bottom-4"
    >
      {toasts.map((toast) => {
        const durationMs = toast.durationMs ?? DEFAULT_TOAST_DURATION_MS;
        return (
          <div
            key={toast.id}
            role="status"
            className="surface-card relative w-full overflow-hidden rounded-xl border border-hairline bg-surface p-3.5 shadow-lg"
          >
            {toast.kind === 'badge' ? (
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 top-2 flex justify-between">
                {CONFETTI_COLORS.map((color, idx) => (
                  <span
                    key={color + idx}
                    className="animate-confetti-dot h-2 w-2 rounded-xs"
                    style={{
                      backgroundColor: color,
                      animationDelay: `${idx * 90}ms`,
                    }}
                  />
                ))}
              </div>
            ) : null}

            <div className="flex items-start gap-3">
              {toast.kind === 'badge' ? (
                <Award
                  className="mt-0.5 h-5 w-5 shrink-0 text-warning"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                  aria-hidden="true"
                />
              )}

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">
                  {toast.title}
                </p>
                {toast.subtitle ? (
                  <p className="mt-0.5 text-xs text-muted">
                    {toast.subtitle}
                  </p>
                ) : null}

                {toast.kind === 'undo' && toast.undoPayload ? (
                  <button
                    type="button"
                    onClick={() => onUndoDelete(toast)}
                    className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-hairline bg-canvas px-3 text-xs font-semibold text-accent transition-colors hover:bg-subtle"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Undo delete</span>
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-muted hover:bg-subtle hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-track/50"
            >
              <div
                className={`animate-toast-countdown h-full w-full ${
                  toast.kind === 'badge' ? 'bg-warning-solid' : 'bg-accent'
                }`}
                style={{ animationDuration: `${durationMs}ms` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
