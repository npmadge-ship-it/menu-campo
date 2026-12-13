import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Receipt,
  Search,
} from 'lucide-react';
import type { AggregatedShoppingItem, CategoryId } from '../types';
import {
  computeTripBudgetSummary,
  formatPriceDelta,
  formatSoles,
  roundCurrency,
  shouldShowPurchaseFormat,
} from '../utils/budgetUtils';
import { normalizeText } from '../utils/textUtils';
import { BottomSheet } from './BottomSheet';

type BudgetView = 'resumen' | 'boleta';
type BoletaFilter = 'Todos' | 'Sin precio' | 'Con precio';

interface BudgetSheetProps {
  open: boolean;
  items: AggregatedShoppingItem[];
  aisleOrder?: CategoryId[];
  daysCount: number;
  defaultDiners: number;
  inHouseNotes?: string;
  hasOptionalYogurt: boolean;
  onToggleOptionalYogurt: () => void;
  onToggleInHouseZero: (item: AggregatedShoppingItem) => void;
  onBatchSaveActualPrices: (updates: Record<string, number | undefined>) => void;
  onClose: () => void;
}

export function BudgetSheet({
  open,
  items,
  aisleOrder,
  daysCount,
  defaultDiners,
  inHouseNotes,
  hasOptionalYogurt,
  onToggleOptionalYogurt,
  onToggleInHouseZero,
  onBatchSaveActualPrices,
  onClose,
}: BudgetSheetProps) {
  const [view, setView] = useState<BudgetView>('resumen');
  const [boletaFilter, setBoletaFilter] = useState<BoletaFilter>('Todos');
  const [boletaQuery, setBoletaQuery] = useState('');
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;

    setView('resumen');
    setBoletaFilter('Todos');
    setBoletaQuery('');
    const initialDrafts: Record<string, string> = {};
    for (const item of items) {
      if (!item.inHouseZero && typeof item.actualPrice === 'number') {
        initialDrafts[item.key] = item.actualPrice.toFixed(2);
      } else {
        initialDrafts[item.key] = '';
      }
    }
    setDraftPrices(initialDrafts);
  }, [open, items]);

  const summary = useMemo(
    () => computeTripBudgetSummary(items, daysCount, defaultDiners, aisleOrder),
    [items, daysCount, defaultDiners, aisleOrder]
  );

  const chimichurriItem = useMemo(
    () => items.find((i) => i.key === 'id:cat-chimichurri' || i.ingredientId === 'cat-chimichurri'),
    [items]
  );

  const activeItemsCount = Math.max(0, summary.totalItemCount - summary.inHouseCount);

  const summaryDelta = useMemo(
    () => formatPriceDelta(summary.actualTotal, summary.comparedEstimatedTotal),
    [summary.actualTotal, summary.comparedEstimatedTotal]
  );

  const draftStats = useMemo(() => {
    let draftTotal = 0;
    let draftEstimatedCompared = 0;
    let draftCount = 0;
    for (const item of items) {
      if (item.inHouseZero) continue;
      const raw = (draftPrices[item.key] ?? '').trim().replace(',', '.');
      if (!raw) continue;
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) {
        draftTotal += parsed;
        draftCount += 1;
        if (typeof item.estimatedCheckoutPrice === 'number') {
          draftEstimatedCompared += item.estimatedCheckoutPrice;
        }
      }
    }
    return {
      draftTotal: roundCurrency(draftTotal),
      draftEstimatedCompared: roundCurrency(draftEstimatedCompared),
      draftCount,
    };
  }, [items, draftPrices]);

  const draftDelta = useMemo(
    () => formatPriceDelta(draftStats.draftTotal, draftStats.draftEstimatedCompared),
    [draftStats]
  );

  const filteredBoletaItems = useMemo(() => {
    const q = normalizeText(boletaQuery);
    return items.filter((item) => {
      if (q && !normalizeText(item.name).includes(q)) return false;
      if (boletaFilter === 'Sin precio') {
        if (item.inHouseZero) return false;
        const val = (draftPrices[item.key] ?? '').trim();
        return val === '';
      }
      if (boletaFilter === 'Con precio') {
        if (item.inHouseZero) return false;
        const val = (draftPrices[item.key] ?? '').trim();
        return val !== '';
      }
      return true;
    });
  }, [items, boletaQuery, boletaFilter, draftPrices]);

  const handleSaveBoleta = (e: React.FormEvent) => {
    e.preventDefault();
    const updates: Record<string, number | undefined> = {};
    for (const item of items) {
      if (item.inHouseZero) continue;
      const raw = (draftPrices[item.key] ?? '').trim().replace(',', '.');
      if (!raw) {
        if (item.actualPrice !== undefined) {
          updates[item.key] = undefined;
        }
      } else {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) {
          const rounded = roundCurrency(parsed);
          if (item.actualPrice !== rounded) {
            updates[item.key] = rounded;
          }
        }
      }
    }
    onBatchSaveActualPrices(updates);
    setView('resumen');
  };

  const footerContent =
    view === 'boleta' ? (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="font-medium text-[#636366]">
            Boleta ({draftStats.draftCount}/{activeItemsCount})
          </span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#111111]">
              {formatSoles(draftStats.draftTotal)}
            </span>
            {draftStats.draftCount > 0 && draftStats.draftEstimatedCompared > 0 && (
              <span
                className={`font-semibold ${
                  draftDelta.tone === 'over'
                    ? 'text-[#B45309]'
                    : 'text-[#15803D]'
                }`}
              >
                ({draftDelta.label})
              </span>
            )}
          </div>
        </div>
        <button
          type="submit"
          form="boleta-batch-form"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0051D5] text-sm font-semibold text-white active:bg-[#0040AD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Guardar precios reales
        </button>
      </div>
    ) : undefined;

  return (
    <BottomSheet
      open={open}
      title="Presupuesto y Comparación"
      subtitle="Referencia promedio Wong / Plaza Vea Lima (S/)"
      onClose={onClose}
      footer={footerContent}
    >
      <div className="space-y-4">
        {/* Segmented Control */}
        <div
          role="tablist"
          aria-label="Vistas de presupuesto"
          className="grid grid-cols-2 gap-1 rounded-xl bg-[#F5F5F7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'resumen'}
            onClick={() => setView('resumen')}
            className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] ${
              view === 'resumen'
                ? 'bg-white text-[#111111] shadow-xs'
                : 'text-[#636366] hover:text-[#111111]'
            }`}
          >
            Resumen
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'boleta'}
            onClick={() => setView('boleta')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] ${
              view === 'boleta'
                ? 'bg-white text-[#111111] shadow-xs'
                : 'text-[#636366] hover:text-[#111111]'
            }`}
          >
            <Receipt className="h-4 w-4" aria-hidden="true" />
            Cargar boleta
          </button>
        </div>

        {view === 'resumen' ? (
          <div className="space-y-4">
            {/* Totals Card */}
            <div className="space-y-3 rounded-2xl bg-[#F5F5F7] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#636366]">
                  Desembolso en caja est.
                </span>
                <span className="text-xl font-bold text-[#111111] tabular-nums">
                  {formatSoles(summary.estimatedCheckoutTotal)}
                </span>
              </div>

              {summary.pricedCount > 0 && (
                <div className="space-y-1.5 border-t border-black/[0.06] pt-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-[#636366]">
                      Real boleta ({summary.pricedCount}/{activeItemsCount} ítems)
                    </span>
                    <div className="text-right tabular-nums">
                      <span className="text-base font-bold text-[#111111]">
                        {formatSoles(summary.actualTotal)}
                      </span>
                      {summary.comparedEstimatedTotal > 0 && (
                        <span
                          className={`ml-2 text-xs font-semibold ${
                            summaryDelta.tone === 'over'
                              ? 'text-[#B45309]'
                              : 'text-[#15803D]'
                          }`}
                        >
                          {summaryDelta.label}
                        </span>
                      )}
                    </div>
                  </div>

                  {summary.pricedCount < activeItemsCount && (
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-[#636366]">
                        Proyectado final (real + est. restante)
                      </span>
                      <span className="font-semibold text-[#111111] tabular-nums">
                        {formatSoles(summary.projectedCheckoutTotal)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-black/[0.06] pt-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] font-medium text-[#636366]">
                    Prorrateado
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#111111]">
                    {formatSoles(summary.estimatedProratedTotal)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#636366]">
                    Caja / día
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#111111]">
                    {formatSoles(
                      summary.pricedCount > 0
                        ? summary.dailyActualProjectedAverage
                        : summary.dailyCheckoutAverage
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#636366]">
                    Porción ({summary.totalPortions}p)
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#111111]">
                    {formatSoles(summary.perPortionProrated)}
                  </p>
                </div>
              </div>
            </div>

            {/* Optional quick switches (Chimichurri + Yogurt Griego) */}
            <div className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
              {chimichurriItem && (
                <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#111111]">
                      Ya tengo chimichurri en casa
                    </p>
                    <p className="text-xs text-[#636366] tabular-nums">
                      Marca S/ 0 en caja (ahorra S/ 12.00)
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(chimichurriItem.inHouseZero)}
                    aria-label="Ya tengo chimichurri en casa"
                    onClick={() => onToggleInHouseZero(chimichurriItem)}
                    className="inline-flex min-h-[44px] min-w-[50px] shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5]"
                  >
                    <span
                      className={`flex h-[26px] w-[44px] items-center rounded-full p-0.5 transition-colors ${
                        chimichurriItem.inHouseZero ? 'bg-[#0051D5]' : 'bg-black/15'
                      }`}
                    >
                      <span
                        className={`h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
                          chimichurriItem.inHouseZero
                            ? 'translate-x-[18px]'
                            : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              )}

              <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#111111]">
                    Yogurt griego natural chico
                  </p>
                  <p className="text-xs text-[#636366] tabular-nums">
                    Extra opcional (+S/ 5.50 · D3 y D6)
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hasOptionalYogurt}
                  aria-label="Incluir yogurt griego natural chico"
                  onClick={onToggleOptionalYogurt}
                  className="inline-flex min-h-[44px] min-w-[50px] shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5]"
                >
                  <span
                    className={`flex h-[26px] w-[44px] items-center rounded-full p-0.5 transition-colors ${
                      hasOptionalYogurt ? 'bg-[#0051D5]' : 'bg-black/15'
                    }`}
                  >
                    <span
                      className={`h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
                        hasOptionalYogurt ? 'translate-x-[18px]' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {summary.pricedCount === 0 && (
              <button
                type="button"
                onClick={() => setView('boleta')}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0051D5] px-4 text-sm font-semibold text-white active:bg-[#0040AD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
              >
                <Receipt className="h-4 w-4" aria-hidden="true" />
                Cargar precios de la boleta
              </button>
            )}

            {/* Category Breakdown */}
            {summary.byCategory.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#636366]">
                  Comparación por pasillo
                </p>
                <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
                  {summary.byCategory.map((row) => {
                    const catDelta = formatPriceDelta(
                      row.actualTotal,
                      row.comparedEstimated
                    );
                    return (
                      <li
                        key={row.category}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#111111]">
                            {row.category}
                          </p>
                          <p className="text-[#636366] tabular-nums">
                            {row.itemCount} {row.itemCount === 1 ? 'ítem' : 'ítems'}
                            {row.inHouseCount > 0 ? ` (${row.inHouseCount} en casa)` : ''}
                          </p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="font-semibold text-[#111111]">
                            Est. {formatSoles(row.estimatedCheckout)}
                          </p>
                          {row.pricedCount > 0 && (
                            <p
                              className={`font-semibold ${
                                catDelta.tone === 'over'
                                  ? 'text-[#B45309]'
                                  : 'text-[#15803D]'
                              }`}
                            >
                              Real {formatSoles(row.actualTotal)}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* In-house S/ 0 notes */}
            {inHouseNotes && (
              <div className="rounded-2xl bg-[#F5F5F7] px-4 py-3 text-xs leading-relaxed text-[#636366]">
                <p className="font-semibold uppercase tracking-wide text-[#111111]">
                  Ya en casa · S/ 0 en caja
                </p>
                <p className="mt-1">{inHouseNotes}</p>
              </div>
            )}
          </div>
        ) : (
          /* Batch receipt entry ("Cargar boleta") */
          <form id="boleta-batch-form" onSubmit={handleSaveBoleta} className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#636366]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={boletaQuery}
                onChange={(e) => setBoletaQuery(e.target.value)}
                placeholder="Buscar producto de la boleta..."
                aria-label="Buscar producto de la boleta"
                className="min-h-[46px] w-full rounded-xl border border-black/10 bg-white pl-10 pr-3.5 text-base text-[#111111] placeholder:text-[#636366] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5]"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(['Todos', 'Sin precio', 'Con precio'] as BoletaFilter[]).map((f) => {
                const active = boletaFilter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBoletaFilter(f)}
                    className={`min-h-[44px] shrink-0 rounded-full border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] ${
                      active
                        ? 'border-[#0051D5] bg-[#0051D5] text-white'
                        : 'border-black/[0.08] bg-white text-[#636366]'
                    }`}
                  >
                    {f}
                  </button>
                );
              })}
            </div>

            {filteredBoletaItems.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#636366]">
                No hay ítems para este filtro.
              </p>
            ) : (
              <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
                {filteredBoletaItems.map((item) => {
                  const val = draftPrices[item.key] ?? '';
                  const parsed = val.trim() ? Number(val.trim().replace(',', '.')) : NaN;
                  const validDraft = Number.isFinite(parsed) && parsed >= 0;
                  const est = item.estimatedCheckoutPrice;
                  const rowDelta =
                    validDraft && typeof est === 'number'
                      ? formatPriceDelta(parsed, est)
                      : null;

                  return (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#111111]">
                          {item.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#636366] tabular-nums">
                          {item.inHouseZero ? (
                            <span>Ya en casa · S/ 0</span>
                          ) : (
                            <>
                              {item.displayQuantity && <span>{item.displayQuantity}</span>}
                              {typeof est === 'number' && (
                                <span>
                                  {item.displayQuantity ? '· ' : ''}Est. {formatSoles(est)}
                                </span>
                              )}
                              {shouldShowPurchaseFormat(item.displayQuantity, item.purchaseFormat) && (
                                <span>· {item.purchaseFormat}</span>
                              )}
                            </>
                          )}
                        </div>
                        {rowDelta && (
                          <p
                            className={`mt-0.5 text-[11px] font-semibold tabular-nums ${
                              rowDelta.tone === 'over'
                                ? 'text-[#B45309]'
                                : 'text-[#15803D]'
                            }`}
                          >
                            {rowDelta.label}
                          </p>
                        )}
                      </div>

                      {item.inHouseZero ? (
                        <span className="shrink-0 text-xs font-semibold text-[#636366] tabular-nums">
                          S/ 0.00
                        </span>
                      ) : (
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="text-xs font-semibold text-[#636366]">
                            S/
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Precio real de ${item.name}`}
                            placeholder={
                              typeof est === 'number' ? est.toFixed(2) : '0.00'
                            }
                            value={val}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setDraftPrices((prev) => ({
                                ...prev,
                                [item.key]: nextVal,
                              }));
                            }}
                            className="min-h-[44px] w-24 rounded-xl border border-black/10 bg-white px-2.5 text-right text-base text-[#111111] placeholder:text-[#636366] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5]"
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </form>
        )}
      </div>
    </BottomSheet>
  );
}
