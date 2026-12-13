import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  MoreHorizontal,
  Plus,
  Receipt,
  RotateCcw,
  Share2,
  ShoppingBasket,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  UNITS,
  type AggregatedShoppingItem,
  type Assignee,
  type CatalogItem,
  type Category,
  type CategoryId,
  type IngredientEntry,
  type Unit,
} from '../types';
import {
  computeTripBudgetSummary,
  formatPriceDelta,
  formatSoles,
  roundCurrency,
  shouldShowPurchaseFormat,
} from '../utils/budgetUtils';
import {
  formatShoppingListForWhatsApp,
  resolveAisleOrder,
  resolveConsolidatedUnit,
} from '../utils/shoppingAggregator';
import { AisleOrderSheet } from './AisleOrderSheet';
import { AnimatedList } from './AnimatedList';
import { BottomSheet } from './BottomSheet';
import { BudgetSheet } from './BudgetSheet';
import { IngredientPickerModal } from './IngredientPickerModal';

type ShoppingFilter = 'Todos' | 'Pendientes' | 'Nicolás' | 'Carmina' | 'Sin asignar';

const FILTERS: ShoppingFilter[] = [
  'Todos',
  'Pendientes',
  'Nicolás',
  'Carmina',
  'Sin asignar',
];

const ASSIGNEE_OPTIONS: Assignee[] = ['Sin asignar', 'Nicolás', 'Carmina'];

export interface QuickEditShoppingPayload {
  assignee: Assignee;
  note: string;
  overrideQuantity?: number;
  overrideUnit?: Unit;
  actualPrice?: number;
  inHouseZero?: boolean;
  overrideCheckoutPrice?: number;
  clearOverrideCheckoutPrice?: boolean;
}

interface ComprasTabProps {
  tripName: string;
  items: AggregatedShoppingItem[];
  catalog: CatalogItem[];
  aisleOrder?: CategoryId[];
  daysCount: number;
  defaultDiners: number;
  inHouseNotes?: string;
  hasOptionalYogurt: boolean;
  aisleOrderOpen: boolean;
  onOpenAisleOrder: (open: boolean) => void;
  onChangeAisleOrder: (nextOrder: CategoryId[]) => void;
  onResetAisleOrder: () => void;
  onToggleCheck: (item: AggregatedShoppingItem) => void;
  onToggleInHouseZero: (item: AggregatedShoppingItem) => void;
  onToggleOptionalYogurt: () => void;
  onBatchSaveActualPrices: (updates: Record<string, number | undefined>) => void;
  onQuickEditItem: (itemKey: string, payload: QuickEditShoppingPayload) => void;
  onAddQuickItem: (entry: IngredientEntry, newCatalogItem?: CatalogItem) => void;
  onAddQuickItems: (
    entries: IngredientEntry[],
    newCatalogItems?: CatalogItem[]
  ) => void;
  onDeleteQuickItem: (quickItemId: string, name: string) => void;
  onNotify: (message: string) => void;
}

export function ComprasTab({
  tripName,
  items,
  catalog,
  aisleOrder,
  daysCount,
  defaultDiners,
  inHouseNotes,
  hasOptionalYogurt,
  aisleOrderOpen,
  onOpenAisleOrder,
  onChangeAisleOrder,
  onResetAisleOrder,
  onToggleCheck,
  onToggleInHouseZero,
  onToggleOptionalYogurt,
  onBatchSaveActualPrices,
  onQuickEditItem,
  onAddQuickItem,
  onAddQuickItems,
  onDeleteQuickItem,
  onNotify,
}: ComprasTabProps) {
  const [activeFilter, setActiveFilter] = useState<ShoppingFilter>('Todos');
  const [checkedSectionOpen, setCheckedSectionOpen] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);

  // Unified item detail + quick edit Bottom Sheet state
  const [editingItem, setEditingItem] = useState<AggregatedShoppingItem | null>(null);
  const [editAssignee, setEditAssignee] = useState<Assignee>('Sin asignar');
  const [editNote, setEditNote] = useState('');
  const [editQtyText, setEditQtyText] = useState('');
  const [editUnit, setEditUnit] = useState<Unit>('und');
  const [editActualPriceText, setEditActualPriceText] = useState('');
  const [editInHouseZero, setEditInHouseZero] = useState(false);
  const [showEstOverride, setShowEstOverride] = useState(false);
  const [editEstCheckoutText, setEditEstCheckoutText] = useState('');
  const [clearEstOverride, setClearEstOverride] = useState(false);

  const orderedCategories = useMemo(
    () => resolveAisleOrder(aisleOrder),
    [aisleOrder]
  );

  const budgetSummary = useMemo(
    () => computeTripBudgetSummary(items, daysCount, defaultDiners, aisleOrder),
    [items, daysCount, defaultDiners, aisleOrder]
  );

  // Per-filter chip counts for quick orientation
  const filterCounts = useMemo<Record<ShoppingFilter, number>>(() => {
    let pending = 0;
    let nicolas = 0;
    let carmina = 0;
    let unassigned = 0;
    for (const item of items) {
      if (!item.checked) pending += 1;
      if (item.assignee === 'Nicolás') nicolas += 1;
      else if (item.assignee === 'Carmina') carmina += 1;
      else unassigned += 1;
    }
    return {
      Todos: items.length,
      Pendientes: pending,
      Nicolás: nicolas,
      Carmina: carmina,
      'Sin asignar': unassigned,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeFilter === 'Todos') return true;
      if (activeFilter === 'Pendientes') return !item.checked;
      return item.assignee === activeFilter;
    });
  }, [items, activeFilter]);

  const pendingItems = useMemo(
    () => filteredItems.filter((item) => !item.checked),
    [filteredItems]
  );

  const checkedItems = useMemo(
    () => filteredItems.filter((item) => item.checked),
    [filteredItems]
  );

  const groupedPending = useMemo(() => {
    const map = new Map<Category, AggregatedShoppingItem[]>();
    for (const item of pendingItems) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return orderedCategories
      .filter((cat) => (map.get(cat)?.length ?? 0) > 0)
      .map((cat) => ({
        category: cat,
        items: map.get(cat)!,
      }));
  }, [pendingItems, orderedCategories]);

  const totalPendingAll = filterCounts.Pendientes;
  const totalCheckedAll = items.length - totalPendingAll;

  const openUnifiedItemSheet = (item: AggregatedShoppingItem) => {
    setEditingItem(item);
    setEditAssignee(item.assignee);
    setEditNote(item.note);
    setEditInHouseZero(Boolean(item.inHouseZero));
    setEditActualPriceText(
      !item.inHouseZero && typeof item.actualPrice === 'number'
        ? item.actualPrice.toFixed(2)
        : ''
    );
    setShowEstOverride(false);
    setEditEstCheckoutText('');
    setClearEstOverride(false);

    if (item.overrideQuantity !== undefined) {
      setEditQtyText(String(item.overrideQuantity));
      setEditUnit(item.overrideUnit ?? resolveConsolidatedUnit(item, catalog));
    } else {
      setEditQtyText('');
      // Prioritize real consolidated unit before catalog defaultUnit
      setEditUnit(resolveConsolidatedUnit(item, catalog));
    }
  };

  const handleSaveQuickEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const trimmedQty = editQtyText.trim();
    const parsedQty = trimmedQty ? Number(trimmedQty.replace(',', '.')) : undefined;
    const validOverrideQty =
      parsedQty !== undefined && Number.isFinite(parsedQty) && parsedQty > 0
        ? parsedQty
        : undefined;

    const trimmedActual = editActualPriceText.trim();
    const parsedActual = trimmedActual
      ? Number(trimmedActual.replace(',', '.'))
      : undefined;
    const validActualPrice =
      !editInHouseZero &&
      parsedActual !== undefined &&
      Number.isFinite(parsedActual) &&
      parsedActual >= 0
        ? roundCurrency(parsedActual)
        : undefined;

    const trimmedEst = editEstCheckoutText.trim();
    const parsedEst = trimmedEst ? Number(trimmedEst.replace(',', '.')) : undefined;
    const validEstOverride =
      showEstOverride &&
      parsedEst !== undefined &&
      Number.isFinite(parsedEst) &&
      parsedEst >= 0
        ? roundCurrency(parsedEst)
        : undefined;

    onQuickEditItem(editingItem.key, {
      assignee: editAssignee,
      note: editNote.trim(),
      overrideQuantity: validOverrideQty,
      overrideUnit: validOverrideQty !== undefined ? editUnit : undefined,
      actualPrice: validActualPrice,
      inHouseZero: editInHouseZero,
      overrideCheckoutPrice: validEstOverride,
      clearOverrideCheckoutPrice: clearEstOverride,
    });
    setEditingItem(null);
  };

  const handleCopyWhatsApp = async () => {
    const text = formatShoppingListForWhatsApp(tripName, items, aisleOrder);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      onNotify('Lista copiada para WhatsApp');
    } catch {
      onNotify('No se pudo copiar automáticamente');
    }
  };

  const renderShoppingRow = (item: AggregatedShoppingItem, index: number) => {
    const showDeltaDetail =
      item.isUpdated &&
      !item.checked &&
      item.previouslyBoughtDisplay &&
      item.deltaRemainingDisplay;

    const showFormatHint =
      !item.inHouseZero &&
      !item.note &&
      shouldShowPurchaseFormat(item.displayQuantity, item.purchaseFormat);

    const hasActual = !item.inHouseZero && typeof item.actualPrice === 'number';
    const hasEstimated =
      !item.inHouseZero && typeof item.estimatedCheckoutPrice === 'number';
    const priceOver =
      hasActual &&
      hasEstimated &&
      item.actualPrice! > item.estimatedCheckoutPrice! + 0.009;

    return (
      <li key={item.key} className="relative bg-white">
        {index > 0 && (
          <div
            aria-hidden="true"
            className="ml-12 border-t border-black/[0.06]"
          />
        )}
        <div className="flex min-h-[50px] items-center">
          {/* Primary tap zone: circular check + name + right qty & price */}
          <button
            type="button"
            onClick={() => onToggleCheck(item)}
            aria-pressed={item.checked}
            className="flex min-h-[50px] min-w-0 flex-1 items-center gap-2 py-2.5 pl-1.5 pr-1 text-left active:bg-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
          >
            {/* 44x44 touch container for 22px circular checkbox */}
            <span className="flex h-11 w-11 shrink-0 items-center justify-center">
              <span
                className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 transition ${
                  item.checked
                    ? 'border-[#1E5631] bg-[#1E5631] text-white'
                    : 'border-black/25 bg-white text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
              </span>
            </span>

            {/* Center: product name (line-clamp-2), Delta-Safe subline, note / purchase format */}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`line-clamp-2 text-[15px] font-medium leading-snug ${
                    item.checked
                      ? 'text-[#575A55] line-through'
                      : 'text-[#1B1E1C]'
                  }`}
                >
                  {item.name}
                </span>

                {item.assignee !== 'Sin asignar' && (
                  <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[#575A55]">
                    · {item.assignee === 'Nicolás' ? 'N' : 'C'}
                  </span>
                )}
              </div>

              {item.isUpdated && !item.checked && (
                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-[#9A3412] tabular-nums">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D97706]"
                    aria-hidden="true"
                  />
                  <span>
                    {showDeltaDetail
                      ? `Actualizado · Ya compraste ${item.previouslyBoughtDisplay} · Faltan ${item.deltaRemainingDisplay}`
                      : 'Actualizado · Cantidad modificada'}
                  </span>
                </p>
              )}

              {item.inHouseZero ? (
                <p className="mt-0.5 text-xs text-[#575A55]">
                  Ya en casa · S/ 0
                </p>
              ) : showFormatHint && item.note ? (
                <p className="mt-0.5 line-clamp-2 text-xs text-[#575A55]">
                  Compra: {item.purchaseFormat} · {item.note}
                </p>
              ) : showFormatHint ? (
                <p className="mt-0.5 line-clamp-1 text-xs text-[#575A55]">
                  Compra: {item.purchaseFormat}
                </p>
              ) : item.note ? (
                <p className="mt-0.5 line-clamp-2 text-xs text-[#575A55]">
                  {item.note}
                </p>
              ) : null}
            </div>

            {/* Right: fixed quantity + estimated/actual price stacked cleanly */}
            {(item.displayQuantity || hasActual || hasEstimated || item.inHouseZero) && (
              <div className="ml-2 shrink-0 text-right tabular-nums">
                {item.displayQuantity && (
                  <span
                    className={`block whitespace-nowrap text-[15px] font-semibold leading-tight ${
                      item.checked || item.inHouseZero
                        ? 'text-[#575A55] line-through'
                        : 'text-[#1E5631]'
                    }`}
                  >
                    {item.displayQuantity}
                  </span>
                )}

                {item.inHouseZero ? (
                  <span className="mt-0.5 block whitespace-nowrap text-[12px] font-medium text-[#575A55]">
                    S/ 0.00
                  </span>
                ) : hasActual ? (
                  <span
                    className={`mt-0.5 block whitespace-nowrap text-[12px] font-semibold ${
                      item.checked
                        ? 'text-[#575A55]'
                        : priceOver
                          ? 'text-[#B45309]'
                          : 'text-[#15803D]'
                    }`}
                  >
                    {formatSoles(item.actualPrice!)}
                  </span>
                ) : hasEstimated ? (
                  <span className="mt-0.5 block whitespace-nowrap text-[12px] font-medium text-[#575A55]">
                    ~{formatSoles(item.estimatedCheckoutPrice!)}
                  </span>
                ) : null}
              </div>
            )}
          </button>

          {/* Single sibling ⋯ button per row (never nested inside the check button) */}
          <button
            type="button"
            onClick={() => openUnifiedItemSheet(item)}
            aria-label={`Opciones y detalle de ${item.name}`}
            className="mr-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#575A55] hover:bg-black/[0.04] active:bg-black/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-1"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </li>
    );
  };

  const budgetBarDelta = formatPriceDelta(
    budgetSummary.actualTotal,
    budgetSummary.comparedEstimatedTotal
  );

  return (
    <div className="space-y-4">
      {/* Compact Ultra Clean header */}
      <section className="space-y-2.5">
        <div className="flex items-start justify-between gap-2 px-0.5">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-bold leading-tight text-[#1B1E1C]">
              {tripName}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#575A55] tabular-nums">
              {totalPendingAll} {totalPendingAll === 1 ? 'pendiente' : 'pendientes'}
              {totalCheckedAll > 0 ? ` · ${totalCheckedAll} comprados` : ''}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Agregar ítem rápido"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#1E5631] text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setActionsMenuOpen(true)}
              aria-label="Más opciones de compras"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-black/[0.06] bg-white text-[#575A55] hover:text-[#1B1E1C] active:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Compact Budget Summary Bar -> opens Budget & Boleta Comparator Sheet */}
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => setBudgetSheetOpen(true)}
            className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-3.5 py-2 text-left active:bg-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Wallet className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-xs tabular-nums">
                {budgetSummary.pricedCount > 0 ? (
                  <div className="space-y-0.5 leading-tight">
                    <p className="font-semibold text-[#1B1E1C]">
                      Real {formatSoles(budgetSummary.actualTotal)}{' '}
                      <span
                        className={
                          budgetBarDelta.tone === 'over'
                            ? 'text-[#B45309]'
                            : 'text-[#15803D]'
                        }
                      >
                        ({budgetBarDelta.label})
                      </span>
                    </p>
                    <p className="text-[11px] font-medium text-[#575A55]">
                      Est. caja {formatSoles(budgetSummary.estimatedCheckoutTotal)} ·{' '}
                      {budgetSummary.pricedCount}/
                      {Math.max(0, budgetSummary.totalItemCount - budgetSummary.inHouseCount)}{' '}
                      en boleta
                    </p>
                  </div>
                ) : (
                  <p className="truncate font-semibold text-[#1B1E1C]">
                    Est. caja {formatSoles(budgetSummary.estimatedCheckoutTotal)}
                    <span className="font-medium text-[#575A55]">
                      {' '}
                      · Prorr. {formatSoles(budgetSummary.estimatedProratedTotal)}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#1E5631]">
              Comparar
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        )}

        {/* Horizontal filter row with counts + subtle right-edge fade cue on mobile */}
        <div className="relative">
          <div
            role="group"
            aria-label="Filtros de compras"
            className="flex gap-1.5 overflow-x-auto pb-0.5 pr-6 no-scrollbar md:pr-0"
          >
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              const count = filterCounts[filter];
              return (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveFilter(filter)}
                  className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-xs font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-1 ${
                    active
                      ? 'border-[#1E5631] bg-[#1E5631] text-white'
                      : 'border-black/[0.06] bg-white text-[#575A55] hover:text-[#1B1E1C] active:bg-black/[0.05]'
                  }`}
                >
                  {filter} ({count})
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#ECEAE4] to-transparent md:hidden"
          />
        </div>
      </section>

      {/* Pending items grouped by aisle — aisle headings outside white cards */}
      {groupedPending.length > 0 ? (
        <div className="space-y-5">
          {groupedPending.map(({ category, items: catItems }) => (
            <section key={category}>
              <div className="mb-1.5 flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[#575A55]">
                  {category}
                </h2>
                <span className="text-xs font-semibold text-[#575A55] tabular-nums">
                  {catItems.length}
                </span>
              </div>
              <div className="overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)]">
                <AnimatedList>
                  {catItems.map((item, idx) => renderShoppingRow(item, idx))}
                </AnimatedList>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-5 py-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1E5631]/10 text-[#1E5631]">
            <ShoppingBasket className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-base font-semibold text-[#1B1E1C]">
            {items.length === 0
              ? 'Tu lista está vacía'
              : activeFilter === 'Todos' || activeFilter === 'Pendientes'
                ? 'Todo comprado'
                : `Sin pendientes para ${activeFilter}`}
          </p>
          <p className="mt-1 text-xs text-[#575A55]">
            {items.length === 0
              ? 'Agrega ingredientes en Viaje o toca "+" arriba.'
              : activeFilter !== 'Todos'
                ? 'Cambia el filtro para ver el resto de la lista.'
                : 'Agrega un ítem rápido con "+" si falta algo.'}
          </p>
          {items.length > 0 && activeFilter !== 'Todos' && (
            <button
              type="button"
              onClick={() => setActiveFilter('Todos')}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1E5631] px-4 text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              Ver todos
            </button>
          )}
        </div>
      )}

      {/* Collapsible Comprados (N) section */}
      {checkedItems.length > 0 && activeFilter !== 'Pendientes' && (
        <section className="pt-1">
          <button
            type="button"
            onClick={() => setCheckedSectionOpen((v) => !v)}
            aria-expanded={checkedSectionOpen}
            className="mb-1.5 flex min-h-[44px] w-full items-center justify-between rounded-xl px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-[#575A55] tabular-nums">
              Comprados ({checkedItems.length})
            </span>
            {checkedSectionOpen ? (
              <ChevronUp className="h-4 w-4 text-[#575A55]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#575A55]" aria-hidden="true" />
            )}
          </button>

          {checkedSectionOpen && (
            <div className="overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)]">
              <AnimatedList>
                {checkedItems.map((item, idx) => renderShoppingRow(item, idx))}
              </AnimatedList>
            </div>
          )}
        </section>
      )}

      {/* Compact ⋯ Actions Sheet (Budget + WhatsApp + Order Aisles) */}
      <BottomSheet
        open={actionsMenuOpen}
        title="Opciones de Compras"
        onClose={() => setActionsMenuOpen(false)}
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              setActionsMenuOpen(false);
              setBudgetSheetOpen(true);
            }}
            className="flex min-h-[50px] w-full items-center gap-3 rounded-xl bg-[#F4F2EC] px-4 text-left text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
          >
            <Receipt className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
            <span>Presupuesto y boleta</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActionsMenuOpen(false);
              void handleCopyWhatsApp();
            }}
            className="flex min-h-[50px] w-full items-center gap-3 rounded-xl bg-[#F4F2EC] px-4 text-left text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
          >
            <Share2 className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
            <span>Copiar para WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActionsMenuOpen(false);
              onOpenAisleOrder(true);
            }}
            className="flex min-h-[50px] w-full items-center gap-3 rounded-xl bg-[#F4F2EC] px-4 text-left text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
          >
            <ArrowUpDown className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
            <span>Ordenar pasillos</span>
          </button>
        </div>
      </BottomSheet>

      {/* Quick Add Item Modal (1-box + WhatsApp multiline paste) */}
      <IngredientPickerModal
        open={quickAddOpen}
        title="Agregar ítem rápido a Compras"
        catalog={catalog}
        onSave={onAddQuickItem}
        onSaveMany={onAddQuickItems}
        onClose={() => setQuickAddOpen(false)}
      />

      {/* Aisle Order Sheet */}
      <AisleOrderSheet
        open={aisleOrderOpen}
        aisleOrder={aisleOrder}
        onChangeOrder={onChangeAisleOrder}
        onResetOrder={onResetAisleOrder}
        onClose={() => onOpenAisleOrder(false)}
      />

      {/* Unified Item Detail + Quick Edit Bottom Sheet (⋯) */}
      <BottomSheet
        open={editingItem !== null}
        title={editingItem?.name ?? ''}
        subtitle={
          editingItem?.displayQuantity
            ? `Total: ${editingItem.displayQuantity}${
                editingItem.overrideQuantity !== undefined
                  ? ` (auto: ${editingItem.autoDisplayQuantity || 'sin cant.'})`
                  : ''
              }`
            : undefined
        }
        onClose={() => setEditingItem(null)}
        footer={
          editingItem ? (
            <div className="flex flex-col gap-2">
              <button
                type="submit"
                form="quick-edit-shopping-form"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E5631] text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Guardar
              </button>

              {editingItem.quickItemId && editingItem.sources.length === 1 && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteQuickItem(editingItem.quickItemId!, editingItem.name);
                    setEditingItem(null);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-red-50 text-sm font-semibold text-red-700 active:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Eliminar ítem rápido
                </button>
              )}
            </div>
          ) : undefined
        }
      >
        {editingItem && (() => {
          const parsedActual = editActualPriceText.trim()
            ? Number(editActualPriceText.trim().replace(',', '.'))
            : NaN;
          const validActual = Number.isFinite(parsedActual) && parsedActual >= 0;
          const parsedEstInput = editEstCheckoutText.trim()
            ? Number(editEstCheckoutText.trim().replace(',', '.'))
            : NaN;
          const activeEstForDelta =
            showEstOverride && Number.isFinite(parsedEstInput) && parsedEstInput >= 0
              ? parsedEstInput
              : editingItem.estimatedCheckoutPrice;
          const liveDelta =
            !editInHouseZero && validActual && typeof activeEstForDelta === 'number'
              ? formatPriceDelta(parsedActual, activeEstForDelta)
              : null;
          const hasReference =
            Boolean(editingItem.purchaseFormat) ||
            typeof editingItem.estimatedCheckoutPrice === 'number' ||
            typeof editingItem.estimatedProratedPrice === 'number' ||
            Boolean(editingItem.buyNote) ||
            Boolean(editingItem.volatile);

          return (
            <div className="space-y-4">
              {/* Purchase reference & pricing metadata */}
              {hasReference && (
                <div className="space-y-2 rounded-2xl bg-[#F4F2EC] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold uppercase tracking-wide text-[#575A55]">
                      Referencia de compra
                    </p>
                    {editingItem.volatile && (
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#9A3412]">
                        Precio volátil
                      </span>
                    )}
                  </div>

                  {editingItem.purchaseFormat && (
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[#575A55]">Formato mínimo</span>
                      <span className="font-semibold text-[#1B1E1C]">
                        {editingItem.purchaseFormat}
                      </span>
                    </div>
                  )}

                  {(typeof editingItem.estimatedCheckoutPrice === 'number' ||
                    typeof editingItem.estimatedProratedPrice === 'number') && (
                    <div className="flex items-baseline justify-between gap-2 tabular-nums">
                      <span className="text-[#575A55]">Est. en caja / prorr.</span>
                      <span className="font-semibold text-[#1B1E1C]">
                        {typeof editingItem.estimatedCheckoutPrice === 'number'
                          ? formatSoles(editingItem.estimatedCheckoutPrice)
                          : '—'}
                        {typeof editingItem.estimatedProratedPrice === 'number'
                          ? ` / ${formatSoles(editingItem.estimatedProratedPrice)}`
                          : ''}
                      </span>
                    </div>
                  )}

                  {editingItem.buyNote && (
                    <p className="leading-relaxed text-[#575A55]">
                      {editingItem.buyNote}
                    </p>
                  )}
                </div>
              )}

              {/* Per-meal breakdown & cooking notes */}
              <div className="rounded-2xl bg-[#F4F2EC] p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#575A55]">
                  Desglose por comida ({editingItem.sources.length})
                </p>
                <ul className="mt-2 space-y-1.5">
                  {editingItem.sources.map((src, idx) => (
                    <li
                      key={`${editingItem.key}-src-${idx}`}
                      className="flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-[#1B1E1C]">
                          {src.label}
                        </span>
                        {src.note && (
                          <p className="text-[#575A55]">{src.note}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-semibold text-[#1E5631] tabular-nums">
                        {src.quantityDisplay}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <form
                id="quick-edit-shopping-form"
                onSubmit={handleSaveQuickEdit}
                className="space-y-4"
              >
                {/* Actual price in receipt + In-house S/ 0 switch */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="quick-edit-actual-price"
                      className="text-sm font-semibold text-[#1B1E1C]"
                    >
                      Precio real en caja (S/)
                    </label>
                    {liveDelta && (
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          liveDelta.tone === 'over'
                            ? 'text-[#B45309]'
                            : 'text-[#15803D]'
                        }`}
                      >
                        {liveDelta.label}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#575A55]">S/</span>
                    <input
                      id="quick-edit-actual-price"
                      type="text"
                      inputMode="decimal"
                      disabled={editInHouseZero}
                      placeholder={
                        editInHouseZero
                          ? '0.00 (en casa)'
                          : typeof editingItem.estimatedCheckoutPrice === 'number'
                            ? `Est. ${editingItem.estimatedCheckoutPrice.toFixed(2)}`
                            : 'Ej. 18.50'
                      }
                      value={editInHouseZero ? '0.00' : editActualPriceText}
                      onChange={(e) => setEditActualPriceText(e.target.value)}
                      className="min-h-[48px] flex-1 rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] tabular-nums disabled:bg-[#F4F2EC] disabled:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                    />
                  </div>

                  {/* Ya lo tengo en casa (S/ 0) switch */}
                  <div className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl bg-[#F4F2EC] px-3.5 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#1B1E1C]">
                        Ya lo tengo en casa (S/ 0)
                      </p>
                      <p className="text-xs text-[#575A55]">
                        Excluye del gasto y lo marca listo
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editInHouseZero}
                      aria-label="Ya lo tengo en casa (S/ 0)"
                      onClick={() => setEditInHouseZero((v) => !v)}
                      className="inline-flex min-h-[44px] min-w-[50px] shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                    >
                      <span
                        className={`flex h-[26px] w-[44px] items-center rounded-full p-0.5 transition-colors ${
                          editInHouseZero ? 'bg-[#1E5631]' : 'bg-black/15'
                        }`}
                      >
                        <span
                          className={`h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
                            editInHouseZero ? 'translate-x-[18px]' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>
                  </div>

                  {/* Optional collapsible checkout estimate override */}
                  {!editInHouseZero && (
                    <div>
                      {!showEstOverride ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowEstOverride(true);
                            setClearEstOverride(false);
                            setEditEstCheckoutText(
                              typeof editingItem.estimatedCheckoutPrice === 'number'
                                ? editingItem.estimatedCheckoutPrice.toFixed(2)
                                : ''
                            );
                          }}
                          className="inline-flex min-h-[44px] items-center text-xs font-semibold text-[#1E5631] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                        >
                          Ajustar estimado en caja (S/)
                        </button>
                      ) : (
                        <div className="space-y-1.5 rounded-xl border border-black/[0.08] bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="quick-edit-est-price"
                              className="text-xs font-semibold text-[#1B1E1C]"
                            >
                              Estimado en caja (S/)
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setShowEstOverride(false);
                                setEditEstCheckoutText('');
                                setClearEstOverride(true);
                              }}
                              className="inline-flex min-h-[36px] items-center text-xs font-semibold text-[#575A55] hover:text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                            >
                              Restaurar
                            </button>
                          </div>
                          <input
                            id="quick-edit-est-price"
                            type="text"
                            inputMode="decimal"
                            placeholder="Ej. 12.00"
                            value={editEstCheckoutText}
                            onChange={(e) => {
                              setClearEstOverride(false);
                              setEditEstCheckoutText(e.target.value);
                            }}
                            className="min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-base text-[#1B1E1C] placeholder:text-[#575A55] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Quick edit quantity & unit */}
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="quick-edit-qty"
                      className="text-sm font-semibold text-[#1B1E1C]"
                    >
                      Ajustar cantidad <span className="font-normal text-[#575A55]">(opc.)</span>
                    </label>
                    {(editingItem.overrideQuantity !== undefined || editQtyText.trim()) && (
                      <button
                        type="button"
                        onClick={() => setEditQtyText('')}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-[#1E5631] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Usar suma auto
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                    <input
                      id="quick-edit-qty"
                      type="text"
                      inputMode="decimal"
                      placeholder={
                        editingItem.autoDisplayQuantity
                          ? `Auto: ${editingItem.autoDisplayQuantity}`
                          : 'Ej. 2'
                      }
                      value={editQtyText}
                      onChange={(e) => setEditQtyText(e.target.value)}
                      className="min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                    />
                    <select
                      aria-label="Unidad"
                      value={editUnit}
                      onChange={(e) => setEditUnit(e.target.value as Unit)}
                      className="min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Assignee */}
                <div>
                  <span className="block text-sm font-semibold text-[#1B1E1C]">
                    Responsable de compra
                  </span>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {ASSIGNEE_OPTIONS.map((option) => {
                      const active = editAssignee === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setEditAssignee(option)}
                          className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
                            active
                              ? 'border-[#1E5631] bg-[#1E5631] text-white'
                              : 'border-black/[0.08] bg-white text-[#1B1E1C]'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Shopping note */}
                <div>
                  <label
                    htmlFor="quick-edit-note"
                    className="block text-sm font-semibold text-[#1B1E1C]"
                  >
                    Nota de compra
                  </label>
                  <input
                    id="quick-edit-note"
                    type="text"
                    maxLength={80}
                    placeholder="Ej. 2 maduras y 2 verdes, sin pepas..."
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                  />
                </div>
              </form>
            </div>
          );
        })()}
      </BottomSheet>

      {/* Budget & Receipt Comparator Sheet */}
      <BudgetSheet
        open={budgetSheetOpen}
        items={items}
        aisleOrder={aisleOrder}
        daysCount={daysCount}
        defaultDiners={defaultDiners}
        inHouseNotes={inHouseNotes}
        hasOptionalYogurt={hasOptionalYogurt}
        onToggleOptionalYogurt={onToggleOptionalYogurt}
        onToggleInHouseZero={onToggleInHouseZero}
        onBatchSaveActualPrices={onBatchSaveActualPrices}
        onClose={() => setBudgetSheetOpen(false)}
      />
    </div>
  );
}
