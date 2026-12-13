import { RotateCcw, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  onUndo?: () => void;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-20 z-50 mx-auto flex max-w-md justify-center px-4 pointer-events-none md:max-w-lg"
    >
      <div className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-2xl bg-[#1C1F1A] px-4 py-3 text-sm font-medium text-white shadow-xl">
        <span className="leading-snug">{toast.text}</span>
        <div className="flex shrink-0 items-center gap-1">
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#D4A359] px-3 py-2 text-sm font-semibold text-[#1C1F1A] active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
              Deshacer
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar aviso"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
