import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Pencil,
  Plus,
  Share2,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import {
  type AggregatedShoppingItem,
  type Assignee,
  type CatalogItem,
  type Category,
  type CategoryId,
  type IngredientEntry,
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
  onQuickEditItem: (itemKey: string, assignee: Assignee, note: string) => void;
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
  const [expandedInfoKeys, setExpandedInfoKeys] = useState<Record<string, boolean>>({});
  const [checkedSectionOpen, setCheckedSectionOpen] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AggregatedShoppingItem | null>(null);
  const [editAssignee, setEditAssignee] = useState<Assignee>('Sin asignar');
  const [editNote, setEditNote] = useState('');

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

  const toggleInfo = (key: string) => {
    setExpandedInfoKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openQuickEdit = (item: AggregatedShoppingItem) => {
    setEditingItem(item);
    setEditAssignee(item.assignee);
    setEditNote(item.note);
  };

  const handleSaveQuickEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    onQuickEditItem(editingItem.key, editAssignee, editNote.trim());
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
    const infoOpen = Boolean(expandedInfoKeys[item.key]);

    return (
      <li key={item.key} className="bg-white">
        <div className="flex min-h-[52px] items-stretch">
          {/* Primary tap zone: check/uncheck (never nests other buttons) */}
          <button
            type="button"
            onClick={() => onToggleCheck(item)}
            aria-pressed={item.checked}
            className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-2.5 pl-3.5 pr-1 text-left active:bg-stone-50"
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                item.checked
                  ? 'border-[#3F5238] bg-[#3F5238] text-white'
                  : 'border-stone-400 bg-white text-transparent'
              }`}
            >
              <Check className="h-4 w-4 stroke-[3]" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span
                  className={`text-[15px] font-semibold leading-snug ${
                    item.checked
                      ? 'text-stone-400 line-through'
                      : 'text-stone-900'
                  }`}
                >
                  {item.name}
                </span>

                {item.displayQuantity && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${
                      item.checked
                        ? 'bg-stone-100 text-stone-400 line-through'
                        : 'bg-[#EDF2EA] text-[#2F4029]'
                    }`}
                  >
                    {item.displayQuantity}
                  </span>
                )}

                {item.isUpdated && !item.checked && (
                  <span className="rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">
                    Actualizado
                  </span>
                )}

                {item.assignee !== 'Sin asignar' && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                      item.assignee === 'Nicolás'
                        ? 'bg-sky-100 text-sky-900'
                        : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {item.assignee === 'Nicolás' ? 'N' : 'C'}
                  </span>
                )}
              </div>

              {item.note && (
                <p
                  className={`mt-0.5 truncate text-xs ${
                    item.checked ? 'text-stone-400' : 'text-stone-600'
                  }`}
                >
                  {item.note}
                </p>
              )}
            </div>
          </button>

          {/* Sibling action buttons (44x44 minimum, never nested) */}
          <div className="flex shrink-0 items-center pr-1">
            <button
              type="button"
              onClick={() => toggleInfo(item.key)}
              aria-expanded={infoOpen}
              aria-label={`Ver origen de ${item.name}`}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition ${
                infoOpen
                  ? 'bg-[#EDF2EA] text-[#3F5238]'
                  : 'text-stone-400 hover:bg-stone-100 hover:text-stone-700'
              }`}
            >
              <Info className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => openQuickEdit(item)}
              aria-label={`Editar responsable o nota de ${item.name}`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* On-demand traceability panel */}
        {infoOpen && (
          <div className="border-t border-stone-100 bg-stone-50 px-4 py-2.5 text-xs text-stone-700">
            <p className="font-semibold text-stone-600">Origen en el menú:</p>
            <p className="mt-0.5 leading-relaxed">
              {item.sources
                .map((src) => `${src.label}: ${src.quantityDisplay}`)
                .join(' · ')}
            </p>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Header summary & global actions */}
      <section className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-stone-900">
              {tripName}
            </h1>
            <p className="text-xs font-medium text-stone-600">
              {totalPendingAll} pend. · {totalCheckedAll} listos
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenAisleOrder(true)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-stone-700 active:bg-stone-200"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-stone-500" />
            <span>Ordenar pasillos</span>
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            aria-label="Copiar lista pendiente para WhatsApp"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800 active:bg-stone-100"
          >
            <Share2 className="h-4 w-4 shrink-0 text-[#3F5238]" />
            <span>Copiar WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#3F5238] px-3 text-xs font-bold text-white shadow-xs active:bg-[#31412B]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Ítem rápido</span>
          </button>
        </div>

        {/* Quick filter bar */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`min-h-[40px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#3F5238] bg-[#3F5238] text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-700 active:bg-stone-100'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </section>

      {/* Pending grouped by custom aisle order */}
      {groupedPending.length > 0 ? (
        <div className="space-y-3">
          {groupedPending.map(({ category, items: catItems }) => (
            <section
              key={category}
              className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50 px-4 py-2">
                <h2 className="text-xs font-bold uppercase tracking-wide text-stone-700">
                  {category}
                </h2>
                <span className="text-xs font-semibold text-stone-500">
                  {catItems.length}
                </span>
              </div>
              <AnimatedList className="divide-y divide-stone-100">
                {catItems.map(renderShoppingRow)}
              </AnimatedList>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white px-5 py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF2EA] text-[#3F5238]">
            <ShoppingBasket className="h-6 w-6" />
          </div>
          <p className="mt-3 text-base font-bold text-stone-900">
            {items.length === 0
              ? 'Tu lista está vacía'
              : activeFilter === 'Todos' || activeFilter === 'Pendientes'
                ? '¡Todo comprado!'
                : `Sin pendientes para ${activeFilter}`}
          </p>
          <p className="mt-1 text-xs text-stone-600">
            {items.length === 0
              ? 'Agrega ingredientes en Viaje o usa "+ Ítem rápido".'
              : 'Puedes cambiar el filtro arriba o agregar un ítem rápido.'}
          </p>
        </div>
      )}

      {/* Collapsible Comprados (N) section */}
      {checkedItems.length > 0 && activeFilter !== 'Pendientes' && (
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
          <button
            type="button"
            onClick={() => setCheckedSectionOpen((v) => !v)}
            aria-expanded={checkedSectionOpen}
            className="flex min-h-[48px] w-full items-center justify-between bg-stone-100 px-4 py-2.5 text-left"
          >
            <span className="text-sm font-bold text-stone-700">
              Comprados ({checkedItems.length})
            </span>
            {checkedSectionOpen ? (
              <ChevronUp className="h-5 w-5 text-stone-600" />
            ) : (
              <ChevronDown className="h-5 w-5 text-stone-600" />
            )}
          </button>

          {checkedSectionOpen && (
            <AnimatedList className="divide-y divide-stone-100">
              {checkedItems.map(renderShoppingRow)}
            </AnimatedList>
          )}
        </section>
      )}

      {/* Quick Add Item Modal (supports 1-box + WhatsApp multiline paste!) */}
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

      {/* Quick Edit Assignee / Note Bottom Sheet */}
      <BottomSheet
        open={editingItem !== null}
        title={editingItem?.name ?? ''}
        subtitle={
          editingItem?.displayQuantity
            ? `Total: ${editingItem.displayQuantity}`
            : undefined
        }
        onClose={() => setEditingItem(null)}
      >
        {editingItem && (
          <form onSubmit={handleSaveQuickEdit} className="space-y-4">
            <div>
              <span className="block text-sm font-semibold text-stone-800">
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
                          ? 'border-[#3F5238] bg-[#3F5238] text-white'
                          : 'border-stone-200 bg-white text-stone-700'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="quick-edit-note"
                className="block text-sm font-semibold text-stone-800"
              >
                Nota corta
              </label>
              <input
                id="quick-edit-note"
                type="text"
                maxLength={80}
                placeholder="Ej. madura, sin pepinillos, light..."
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 focus:border-[#3F5238] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3F5238] text-base font-semibold text-white active:bg-[#31412B]"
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
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 text-sm font-semibold text-red-800"
                >
                  <Trash2 className="h-4 w-4" />
                  Eliminar ítem rápido
                </button>
              )}
            </div>
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
