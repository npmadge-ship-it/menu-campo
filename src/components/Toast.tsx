import { RotateCcw, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  onUndo?: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

/**
 * Positioned below the 48px header (`top-14 z-[60]`) so toasts NEVER cover
 * submit/save buttons inside an open BottomSheet.
 */
export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-14 z-[60] mx-auto flex max-w-md justify-center px-3 md:max-w-lg"
    >
      <div className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-2xl border border-black/10 bg-[#1B1E1C] px-4 py-2.5 text-sm font-medium text-white shadow-xl">
        <span className="leading-snug">{toast.text}</span>
        <div className="flex shrink-0 items-center gap-1">
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-[#1E5631] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B1E1C]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Deshacer
            </button>
          )}
          {toast.onAction && toast.actionLabel && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                onDismiss();
              }}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-white px-3 py-2 text-sm font-semibold text-[#1E5631] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B1E1C]"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar aviso"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-white/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
