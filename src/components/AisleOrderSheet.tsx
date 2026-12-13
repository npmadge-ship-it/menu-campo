import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { CATEGORIES, type CategoryId } from '../types';
import { resolveAisleOrder } from '../utils/shoppingAggregator';
import { BottomSheet } from './BottomSheet';

interface AisleOrderSheetProps {
  open: boolean;
  aisleOrder?: CategoryId[];
  onChangeOrder: (nextOrder: CategoryId[]) => void;
  onResetOrder: () => void;
  onClose: () => void;
}

export function AisleOrderSheet({
  open,
  aisleOrder,
  onChangeOrder,
  onResetOrder,
  onClose,
}: AisleOrderSheetProps) {
  const ordered = resolveAisleOrder(aisleOrder);
  const isDefault = ordered.every((cat, idx) => cat === CATEGORIES[idx]);

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeOrder(next);
  };

  return (
    <BottomSheet
      open={open}
      title="Ordenar pasillos"
      subtitle="Se aplica en Compras y al copiar para WhatsApp"
      onClose={onClose}
    >
      <div className="space-y-3">
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
          {ordered.map((cat, idx) => (
            <li
              key={cat}
              className="flex min-h-[52px] items-center justify-between gap-2 pl-3.5 pr-1.5 py-1"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-bold text-stone-600">
                  {idx + 1}
                </span>
                <span className="truncate text-sm font-semibold text-stone-900">
                  {cat}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  aria-label={`Subir pasillo ${cat}`}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 active:bg-stone-200 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === ordered.length - 1}
                  onClick={() => move(idx, 1)}
                  aria-label={`Bajar pasillo ${cat}`}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 active:bg-stone-200 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            disabled={isDefault}
            onClick={onResetOrder}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 active:bg-stone-100 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            Restablecer orden
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[#3F5238] px-4 text-sm font-semibold text-white active:bg-[#31412B]"
          >
            Listo
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
