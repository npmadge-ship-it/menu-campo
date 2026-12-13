import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Custom lightweight responsive Bottom Sheet (mobile) / centered modal (md+ desktop).
 * Built purely with Tailwind CSS — avoids vaul/iOS Safari keyboard issues, respects safe areas,
 * Escape key, backdrop dismiss, and prefers-reduced-motion.
 */
export function BottomSheet({
  open,
  title,
  subtitle,
  onClose,
  children,
}: BottomSheetProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] md:items-center md:p-4 motion-safe:animate-[fadeIn_160ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl md:max-w-lg md:rounded-2xl motion-safe:animate-[sheetSlideUp_200ms_cubic-bezier(0.16,1,0.3,1)]">
        {/* Mobile visual grab handle */}
        <div className="flex justify-center pt-2.5 pb-0.5 md:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-stone-300" />
        </div>

        {/* Sticky header */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-5 py-3">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate text-lg font-bold text-stone-900"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-xs font-medium text-[#3F5238]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100 active:bg-stone-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body with iOS safe-area bottom inset */}
        <div className="overflow-y-auto px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}
