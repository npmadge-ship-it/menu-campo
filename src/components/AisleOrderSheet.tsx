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
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            disabled={isDefault}
            onClick={onResetOrder}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F4F2EC] px-3 text-sm font-semibold text-[#1B1E1C] active:bg-black/10 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Restablecer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-[#1E5631] px-4 text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            Listo
          </button>
        </div>
      }
    >
      <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)]">
        {ordered.map((cat, idx) => (
          <li
            key={cat}
            className="flex min-h-[50px] items-center justify-between gap-2 py-1 pl-3.5 pr-1.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="w-5 shrink-0 text-xs font-semibold text-[#575A55] tabular-nums">
                {idx + 1}.
              </span>
              <span className="truncate text-[15px] font-medium text-[#1B1E1C]">
                {cat}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                aria-label={`Subir pasillo ${cat}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#F4F2EC] text-[#1B1E1C] active:bg-black/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={idx === ordered.length - 1}
                onClick={() => move(idx, 1)}
                aria-label={`Bajar pasillo ${cat}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#F4F2EC] text-[#1B1E1C] active:bg-black/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
