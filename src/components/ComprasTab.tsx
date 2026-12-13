import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Share2,
  ShoppingBasket,
  Trash2,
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
  formatShoppingListForWhatsApp,
  resolveAisleOrder,
} from '../utils/shoppingAggregator';
import { AisleOrderSheet } from './AisleOrderSheet';
import { AnimatedList } from './AnimatedList';
import { BottomSheet } from './BottomSheet';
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
}

interface ComprasTabProps {
  tripName: string;
  items: AggregatedShoppingItem[];
  catalog: CatalogItem[];
  aisleOrder?: CategoryId[];
  aisleOrderOpen: boolean;
  onOpenAisleOrder: (open: boolean) => void;
  onChangeAisleOrder: (nextOrder: CategoryId[]) => void;
  onResetAisleOrder: () => void;
  onToggleCheck: (item: AggregatedShoppingItem) => void;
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
  aisleOrderOpen,
  onOpenAisleOrder,
  onChangeAisleOrder,
  onResetAisleOrder,
  onToggleCheck,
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

  // Unified item detail + quick edit Bottom Sheet state
  const [editingItem, setEditingItem] = useState<AggregatedShoppingItem | null>(null);
  const [editAssignee, setEditAssignee] = useState<Assignee>('Sin asignar');
  const [editNote, setEditNote] = useState('');
  const [editQtyText, setEditQtyText] = useState('');
  const [editUnit, setEditUnit] = useState<Unit>('und');

  const orderedCategories = useMemo(
    () => resolveAisleOrder(aisleOrder),
    [aisleOrder]
  );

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

  const totalPendingAll = useMemo(
    () => items.filter((i) => !i.checked).length,
    [items]
  );
  const totalCheckedAll = items.length - totalPendingAll;

  const openUnifiedItemSheet = (item: AggregatedShoppingItem) => {
    setEditingItem(item);
    setEditAssignee(item.assignee);
    setEditNote(item.note);

    if (item.overrideQuantity !== undefined) {
      setEditQtyText(String(item.overrideQuantity));
      setEditUnit(item.overrideUnit ?? 'und');
    } else {
      setEditQtyText('');
      // Infer sensible default unit from catalog or current fingerprint
      const catItem = item.ingredientId
        ? catalog.find((c) => c.id === item.ingredientId)
        : undefined;
      if (catItem) {
        setEditUnit(catItem.defaultUnit);
      } else if (item.fingerprint.grams > 0) {
        setEditUnit(item.fingerprint.grams >= 1000 ? 'kg' : 'g');
      } else if (item.fingerprint.ml > 0) {
        setEditUnit(item.fingerprint.ml >= 1000 ? 'L' : 'ml');
      } else {
        const firstUnit = Object.keys(item.fingerprint.units)[0] as Unit | undefined;
        setEditUnit(firstUnit ?? 'und');
      }
    }
  };

  const handleSaveQuickEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const trimmedQty = editQtyText.trim();
    const parsedQty = trimmedQty ? Number(trimmedQty.replace(',', '.')) : undefined;
    const validOverrideQty =
      parsedQty !== undefined && !Number.isNaN(parsedQty) && parsedQty > 0
        ? parsedQty
        : undefined;

    onQuickEditItem(editingItem.key, {
      assignee: editAssignee,
      note: editNote.trim(),
      overrideQuantity: validOverrideQty,
      overrideUnit: validOverrideQty !== undefined ? editUnit : undefined,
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

  const renderShoppingRow = (item: AggregatedShoppingItem) => {
    return (
      <li key={item.key} className="bg-white">
        <div className="flex min-h-[50px] items-center">
          {/* Primary tap zone: Apple Reminders circular check + name + fixed right quantity */}
          <button
            type="button"
            onClick={() => onToggleCheck(item)}
            aria-pressed={item.checked}
            className="flex min-h-[50px] min-w-0 flex-1 items-center gap-2.5 py-2 pl-2.5 pr-1 text-left active:bg-[#F2F2F7]"
          >
            {/* 44x44 visual/touch container for circular Apple Reminders checkbox */}
            <span className="flex h-8 w-8 shrink-0 items-center justify-center">
              <span
                className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 transition ${
                  item.checked
                    ? 'border-[#0051D5] bg-[#0051D5] text-white'
                    : 'border-[#C7C7CC] bg-white text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
            </span>

            {/* Center: product name + optional badges + conditional single/manual note */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`truncate text-[15px] font-medium leading-snug ${
                    item.checked
                      ? 'text-[#8E8E93] line-through'
                      : 'text-[#1C1C1E]'
                  }`}
                >
                  {item.name}
                </span>

                {item.isUpdated && !item.checked && (
                  <span className="shrink-0 rounded-md bg-[#FFF4E5] px-1.5 py-0.5 text-[10px] font-bold text-[#9A3412]">
                    Actualizado
                  </span>
                )}

                {item.assignee !== 'Sin asignar' && (
                  <span className="shrink-0 rounded-md bg-[#E5E5EA] px-1.5 py-0.5 text-[10px] font-bold text-[#3A3A3C]">
                    {item.assignee === 'Nicolás' ? 'N' : 'C'}
                  </span>
                )}
              </div>

              {item.note && (
                <p
                  className={`mt-0.5 truncate text-xs ${
                    item.checked ? 'text-[#8E8E93]' : 'text-[#636366]'
                  }`}
                >
                  {item.note}
                </p>
              )}
            </div>

            {/* Right: fixed right-aligned tabular-nums quantity (NEVER wraps below name) */}
            {item.displayQuantity && (
              <span
                className={`ml-1.5 shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  item.checked
                    ? 'bg-[#F2F2F7] text-[#8E8E93] line-through'
                    : 'bg-[#F2F2F7] text-[#0051D5]'
                }`}
              >
                {item.displayQuantity}
              </span>
            )}
          </button>

          {/* Single sibling ⋯ button per row (never nested inside the check button) */}
          <button
            type="button"
            onClick={() => openUnifiedItemSheet(item)}
            aria-label={`Opciones y detalle de ${item.name}`}
            className="mr-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#636366] hover:bg-[#F2F2F7] active:bg-[#E5E5EA]"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-3">
      {/* Ultra-compact iOS header bar (frees ~100px so 1st aisle is visible immediately) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="min-w-0 flex-1">
            <h1 className="text-[17px] font-bold leading-tight text-[#1C1C1E]">
              {tripName}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#636366] tabular-nums">
              {totalPendingAll} pend. · {totalCheckedAll} listos
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Agregar ítem rápido"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#0051D5] text-white shadow-2xs active:bg-[#0040AD]"
            >
              <Plus className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setActionsMenuOpen(true)}
              aria-label="Más opciones de compras"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E5EA] bg-white text-[#1C1C1E] active:bg-[#E5E5EA]"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Single horizontal filter row (no visible scrollbar) */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#0051D5] bg-[#0051D5] text-white'
                    : 'border-[#E5E5EA] bg-white text-[#3A3A3C] active:bg-[#E5E5EA]'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </section>

      {/* Pending items grouped by aisle — aisle headings OUTSIDE the white card (iOS style) */}
      {groupedPending.length > 0 ? (
        <div className="space-y-4">
          {groupedPending.map(({ category, items: catItems }) => (
            <section key={category}>
              <div className="mb-1.5 flex items-center justify-between px-1">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#3A3A3C]">
                  {category}
                </h2>
                <span className="text-xs font-semibold text-[#636366] tabular-nums">
                  {catItems.length}
                </span>
              </div>
              <div className="overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white">
                <AnimatedList className="divide-y divide-[#E5E5EA]">
                  {catItems.map(renderShoppingRow)}
                </AnimatedList>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E5E5EA] bg-white px-5 py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#007AFF]/10 text-[#0051D5]">
            <ShoppingBasket className="h-6 w-6" />
          </div>
          <p className="mt-3 text-base font-bold text-[#1C1C1E]">
            {items.length === 0
              ? 'Tu lista está vacía'
              : activeFilter === 'Todos' || activeFilter === 'Pendientes'
                ? '¡Todo comprado!'
                : `Sin pendientes para ${activeFilter}`}
          </p>
          <p className="mt-1 text-xs text-[#636366]">
            {items.length === 0
              ? 'Agrega ingredientes en Viaje o toca "+" arriba.'
              : 'Puedes cambiar el filtro arriba o agregar un ítem rápido.'}
          </p>
        </div>
      )}

      {/* Collapsible Comprados (N) section */}
      {checkedItems.length > 0 && activeFilter !== 'Pendientes' && (
        <section className="pt-1">
          <button
            type="button"
            onClick={() => setCheckedSectionOpen((v) => !v)}
            aria-expanded={checkedSectionOpen}
            className="mb-1.5 flex min-h-[44px] w-full items-center justify-between px-1 text-left"
          >
            <span className="text-xs font-bold uppercase tracking-wide text-[#636366] tabular-nums">
              Comprados ({checkedItems.length})
            </span>
            {checkedSectionOpen ? (
              <ChevronUp className="h-4 w-4 text-[#636366]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#636366]" />
            )}
          </button>

          {checkedSectionOpen && (
            <div className="overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white">
              <AnimatedList className="divide-y divide-[#E5E5EA]">
                {checkedItems.map(renderShoppingRow)}
              </AnimatedList>
            </div>
          )}
        </section>
      )}

      {/* Compact ⋯ Actions Sheet (WhatsApp + Order Aisles) */}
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
              void handleCopyWhatsApp();
            }}
            className="flex min-h-[50px] w-full items-center gap-3 rounded-2xl border border-[#E5E5EA] bg-[#F2F2F7] px-4 text-left text-sm font-semibold text-[#1C1C1E] active:bg-[#E5E5EA]"
          >
            <Share2 className="h-5 w-5 shrink-0 text-[#0051D5]" />
            <span>Copiar para WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActionsMenuOpen(false);
              onOpenAisleOrder(true);
            }}
            className="flex min-h-[50px] w-full items-center gap-3 rounded-2xl border border-[#E5E5EA] bg-[#F2F2F7] px-4 text-left text-sm font-semibold text-[#1C1C1E] active:bg-[#E5E5EA]"
          >
            <ArrowUpDown className="h-5 w-5 shrink-0 text-[#0051D5]" />
            <span>Ordenar pasillos</span>
          </button>
        </div>
      </BottomSheet>

      {/* Quick Add Item Modal (supports 1-box + WhatsApp multiline paste) */}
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
      >
        {editingItem && (
          <div className="space-y-4">
            {/* Per-meal breakdown & cooking notes (always visible here, never misleading on main row) */}
            <div className="rounded-2xl border border-[#E5E5EA] bg-[#F2F2F7] p-3.5">
              <p className="text-xs font-bold uppercase tracking-wide text-[#636366]">
                Desglose por comida ({editingItem.sources.length})
              </p>
              <ul className="mt-2 space-y-1.5">
                {editingItem.sources.map((src, idx) => (
                  <li
                    key={`${editingItem.key}-src-${idx}`}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-[#1C1C1E]">
                        {src.label}
                      </span>
                      {src.note && (
                        <p className="text-[#636366]">{src.note}</p>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold text-[#0051D5] tabular-nums">
                      {src.quantityDisplay}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <form onSubmit={handleSaveQuickEdit} className="space-y-4">
              {/* Quick edit quantity & unit */}
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="quick-edit-qty"
                    className="text-sm font-semibold text-[#1C1C1E]"
                  >
                    Ajustar cantidad <span className="font-normal text-[#636366]">(opc.)</span>
                  </label>
                  {(editingItem.overrideQuantity !== undefined || editQtyText.trim()) && (
                    <button
                      type="button"
                      onClick={() => setEditQtyText('')}
                      className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#0051D5]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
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
                    className="min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-3.5 text-base text-[#1C1C1E] tabular-nums focus:border-[#007AFF] focus:outline-none"
                  />
                  <select
                    aria-label="Unidad"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value as Unit)}
                    className="min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-3 text-base text-[#1C1C1E] focus:border-[#007AFF] focus:outline-none"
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
                <span className="block text-sm font-semibold text-[#1C1C1E]">
                  Responsable de compra
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {ASSIGNEE_OPTIONS.map((option) => {
                    const active = editAssignee === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setEditAssignee(option)}
                        className={`min-h-[46px] rounded-xl border px-2 text-xs font-semibold ${
                          active
                            ? 'border-[#0051D5] bg-[#0051D5] text-white'
                            : 'border-[#E5E5EA] bg-white text-[#1C1C1E]'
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
                  className="block text-sm font-semibold text-[#1C1C1E]"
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
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-3.5 text-base text-[#1C1C1E] focus:border-[#007AFF] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0051D5] text-base font-semibold text-white active:bg-[#0040AD]"
                >
                  <Check className="h-5 w-5" />
                  Guardar
                </button>

                {editingItem.quickItemId && editingItem.sources.length === 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteQuickItem(editingItem.quickItemId!, editingItem.name);
                      setEditingItem(null);
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                    Eliminar ítem rápido
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
