import { RotateCcw, X } from 'lucide-react';

export interface ToastNotice {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface ActionToastProps {
  toast: ToastNotice | null;
  onDismiss: () => void;
}

export function ActionToast({ toast, onDismiss }: ActionToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-0 bottom-20 left-0 z-50 flex justify-center px-4 md:bottom-6"
    >
      <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-3 text-sm text-[var(--pf-text-ink)] shadow-lg">
        <p className="min-w-0 flex-1 truncate font-medium">{toast.message}</p>

        <div className="flex shrink-0 items-center gap-1.5">
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--pf-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] active:scale-[0.97]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{toast.undoLabel ?? 'Undo'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--pf-text-muted)] transition-colors hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
