import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Custom lightweight responsive Bottom Sheet (mobile) / centered modal (md+ desktop).
 * Includes full keyboard focus trap, focus restoration on close, Escape dismiss,
 * sticky footer support for iOS keyboard, and safe-area-inset-bottom.
 */
export function BottomSheet({
  open,
  title,
  subtitle,
  onClose,
  footer,
  children,
}: BottomSheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus first focusable element inside dialog if nothing inside already took autoFocus
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      if (panel.contains(document.activeElement)) return;
      const focusables = panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    }, 20);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
          (el) => el.offsetParent !== null
        );
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !panel.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        window.setTimeout(() => prev.focus(), 0);
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[1px] md:items-center md:p-4 motion-safe:animate-[fadeIn_160ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-black/[0.06] bg-white shadow-2xl focus:outline-none md:max-w-lg md:rounded-2xl motion-safe:animate-[sheetSlideUp_200ms_cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* Mobile visual grab handle */}
        <div className="flex justify-center pt-2.5 pb-0.5 md:hidden" aria-hidden="true">
          <div className="h-1 w-9 rounded-full bg-black/15" />
        </div>

        {/* Sticky header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] px-5 py-3">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate text-[17px] font-bold text-[#1B1E1C]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-xs font-medium text-[#575A55] tabular-nums">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#F4F2EC] text-[#575A55] hover:text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div
          className={`flex-1 overflow-y-auto px-5 pt-4 ${
            footer ? 'pb-4' : 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </div>

        {/* Optional sticky footer (always visible above iOS keyboard) */}
        {footer && (
          <div className="shrink-0 border-t border-black/[0.06] bg-white px-5 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
