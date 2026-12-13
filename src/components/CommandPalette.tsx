import { useEffect, useMemo, useState } from 'react';
import { Command } from 'cmdk';
import {
  ArrowUpDown,
  CalendarDays,
  Copy,
  Lock,
  Package,
  Plus,
  Search,
  Share2,
  ShoppingCart,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type {
  ActiveTab,
  CatalogItem,
  IngredientEntry,
  MealType,
  Trip,
} from '../types';
import { formatShortDay } from '../utils/dateUtils';
import { fuzzySearchItems, searchCatalog } from '../utils/fuzzySearch';
import {
  parseSingleIngredientLine,
  parsedToIngredientEntry,
} from '../utils/ingredientParser';
import { formatEntryQuantity } from '../utils/shoppingAggregator';

interface ActiveMealTarget {
  dayDate: string;
  mealType: MealType;
  label: string;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeTrip: Trip;
  catalog: CatalogItem[];
  shoppingMode: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleShoppingMode: () => void;
  onDuplicateTrip: () => void;
  onOpenAisleOrder: () => void;
  onCopyWhatsApp: () => void;
  onQuickAddToMeal: (
    dayDate: string,
    mealType: MealType,
    entry: IngredientEntry
  ) => void;
  onQuickAddToExtras: (entry: IngredientEntry) => void;
  onQuickAddToCompras: (entry: IngredientEntry) => void;
}

interface QuickActionDef {
  id: string;
  label: string;
  keywords: string;
  icon: typeof CalendarDays;
  run: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  activeTrip,
  catalog,
  shoppingMode,
  onSelectTab,
  onToggleShoppingMode,
  onDuplicateTrip,
  onOpenAisleOrder,
  onCopyWhatsApp,
  onQuickAddToMeal,
  onQuickAddToExtras,
  onQuickAddToCompras,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery('');
    }
  }, [open]);

  const activeMeals = useMemo<ActiveMealTarget[]>(() => {
    const slots: ActiveMealTarget[] = [];
    for (const day of activeTrip.days) {
      const prefix = formatShortDay(day.date);
      if (day.almuerzo.enabled) {
        slots.push({
          dayDate: day.date,
          mealType: 'almuerzo',
          label: `${prefix} Almuerzo${day.almuerzo.tag ? ` (${day.almuerzo.tag})` : ''}`,
        });
      }
      if (day.cena.enabled) {
        slots.push({
          dayDate: day.date,
          mealType: 'cena',
          label: `${prefix} Cena${day.cena.tag ? ` (${day.cena.tag})` : ''}`,
        });
      }
    }
    return slots;
  }, [activeTrip.days]);

  const parsed = useMemo(() => {
    if (!query.trim()) return null;
    return parseSingleIngredientLine(query, catalog);
  }, [query, catalog]);

  const catalogSuggestions = useMemo(() => {
    if (!query.trim()) return [];
    const searchTerm = parsed?.rawName || query;
    return searchCatalog(catalog, searchTerm, 4);
  }, [query, parsed, catalog]);

  const actions = useMemo<QuickActionDef[]>(
    () => [
      {
        id: 'nav-viaje',
        label: 'Ir a Viaje (Planificador)',
        keywords: 'viaje dias comidas menu planificador',
        icon: CalendarDays,
        run: () => onSelectTab('viaje'),
      },
      {
        id: 'nav-compras',
        label: 'Ir a Compras (Lista consolidada)',
        keywords: 'compras lista supermercado',
        icon: ShoppingCart,
        run: () => onSelectTab('compras'),
      },
      {
        id: 'nav-base',
        label: 'Ir a Base (Básicos, Catálogo y Combos)',
        keywords: 'base basicos catalogo combos ingredientes',
        icon: Package,
        run: () => onSelectTab('base'),
      },
      {
        id: 'toggle-shopping-mode',
        label: shoppingMode
          ? 'Desactivar Modo Compras'
          : 'Activar Modo Compras (pantalla activa)',
        keywords: 'modo compras bloquear pantalla despierta super',
        icon: Lock,
        run: onToggleShoppingMode,
      },
      {
        id: 'order-aisles',
        label: 'Ordenar pasillos de supermercado',
        keywords: 'ordenar pasillos categorias compras',
        icon: ArrowUpDown,
        run: onOpenAisleOrder,
      },
      {
        id: 'copy-whatsapp',
        label: 'Copiar lista pendiente para WhatsApp',
        keywords: 'copiar whatsapp compartir lista',
        icon: Share2,
        run: onCopyWhatsApp,
      },
      {
        id: 'duplicate-trip',
        label: `Duplicar viaje "${activeTrip.name}"`,
        keywords: 'duplicar clonar viaje copia nuevo',
        icon: Copy,
        run: onDuplicateTrip,
      },
    ],
    [
      activeTrip.name,
      shoppingMode,
      onSelectTab,
      onToggleShoppingMode,
      onOpenAisleOrder,
      onCopyWhatsApp,
      onDuplicateTrip,
    ]
  );

  const visibleActions = useMemo(() => {
    if (!query.trim()) return actions;
    return fuzzySearchItems(
      actions,
      query,
      (a) => `${a.label} ${a.keywords}`,
      5
    ).map((r) => r.item);
  }, [actions, query]);

  const closeAndRun = (fn: () => void) => {
    fn();
    onOpenChange(false);
  };

  const parsedSummary = parsed
    ? `${parsed.name}${
        parsed.quantity !== undefined
          ? ` · ${formatEntryQuantity(parsed.quantity, parsed.unit)}`
          : ''
      }${parsed.note ? ` (${parsed.note})` : ''}`
    : '';

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Paleta rápida de Menú Campo"
      shouldFilter={false}
      overlayClassName="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]"
      contentClassName="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
    >
      <div className="flex items-center gap-2.5 border-b border-stone-200 px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-stone-400" />
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder='Escribe "400g pollo", "plyo" o busca una acción...'
          className="w-full bg-transparent text-base text-stone-900 placeholder:text-stone-400 focus:outline-none"
        />
        <kbd className="hidden rounded-md border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-500 sm:inline-block">
          ESC
        </kbd>
      </div>

      <Command.List className="max-h-[60vh] overflow-y-auto p-2">
        <Command.Empty className="py-8 text-center text-sm text-stone-500">
          Sin resultados para &ldquo;{query}&rdquo;
        </Command.Empty>

        {/* Direct 1-box ingredient actions when user typed an ingredient */}
        {parsed && (
          <Command.Group
            heading="Agregar rápido (1 caja)"
            className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-stone-500"
          >
            <Command.Item
              value={`add-compras-${parsedSummary}`}
              onSelect={() =>
                closeAndRun(() =>
                  onQuickAddToCompras(parsedToIngredientEntry(parsed))
                )
              }
              className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-stone-900 aria-selected:bg-[#EDF2EA] aria-selected:text-[#2F4029]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <ShoppingCart className="h-4 w-4 shrink-0 text-[#3F5238]" />
                <span className="truncate font-semibold">
                  Agregar a Compras: {parsedSummary}
                </span>
              </span>
              <span className="shrink-0 text-xs text-stone-500">
                {parsed.category}
              </span>
            </Command.Item>

            {!shoppingMode && (
              <Command.Item
                value={`add-extras-${parsedSummary}`}
                onSelect={() =>
                  closeAndRun(() =>
                    onQuickAddToExtras(parsedToIngredientEntry(parsed))
                  )
                }
                className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-stone-900 aria-selected:bg-[#EDF2EA] aria-selected:text-[#2F4029]"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#3F5238]" />
                  <span className="truncate font-medium">
                    Agregar a Extras del viaje: {parsedSummary}
                  </span>
                </span>
              </Command.Item>
            )}

            {!shoppingMode &&
              activeMeals.slice(0, 3).map((slot) => (
                <Command.Item
                  key={`${slot.dayDate}-${slot.mealType}`}
                  value={`add-meal-${slot.dayDate}-${slot.mealType}-${parsedSummary}`}
                  onSelect={() =>
                    closeAndRun(() =>
                      onQuickAddToMeal(
                        slot.dayDate,
                        slot.mealType,
                        parsedToIngredientEntry(parsed)
                      )
                    )
                  }
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-stone-900 aria-selected:bg-[#EDF2EA] aria-selected:text-[#2F4029]"
                >
                  <Utensils className="h-4 w-4 shrink-0 text-stone-500" />
                  <span className="truncate">
                    Agregar a <strong>{slot.label}</strong>: {parsedSummary}
                  </span>
                </Command.Item>
              ))}
          </Command.Group>
        )}

        {/* Catalog fuzzy suggestions to quickly snap an item */}
        {catalogSuggestions.length > 0 && (
          <Command.Group
            heading="Catálogo (búsqueda tolerante)"
            className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-stone-500"
          >
            {catalogSuggestions.map((item) => (
              <Command.Item
                key={item.id}
                value={`cat-${item.id}-${item.name}`}
                onSelect={() => {
                  const qtyPrefix =
                    parsed?.quantity !== undefined
                      ? `${parsed.quantity}${parsed.unit ? ` ${parsed.unit}` : ''} `
                      : '';
                  const entry = parsedToIngredientEntry({
                    id: item.id,
                    rawLine: `${qtyPrefix}${item.name}`,
                    rawName: item.name,
                    name: item.name,
                    ingredientId: item.id,
                    category: item.category,
                    quantity: parsed?.quantity,
                    unit:
                      parsed?.quantity !== undefined
                        ? parsed.unit ?? item.defaultUnit
                        : undefined,
                    assignee: parsed?.assignee ?? 'Sin asignar',
                    note: parsed?.note,
                    matchedCatalog: true,
                  });
                  closeAndRun(() => onQuickAddToCompras(entry));
                }}
                className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-stone-800 aria-selected:bg-stone-100"
              >
                <span className="flex items-center gap-2">
                  <Plus className="h-3.5 w-3.5 text-[#3F5238]" />
                  <span>{item.name}</span>
                </span>
                <span className="text-xs text-stone-500">
                  {item.category} · {item.defaultUnit}
                </span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {/* Navigation & App Actions */}
        {visibleActions.length > 0 && (
          <Command.Group
            heading="Acciones rápidas"
            className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-stone-500"
          >
            {visibleActions.map((action) => {
              const Icon = action.icon;
              return (
                <Command.Item
                  key={action.id}
                  value={action.id}
                  onSelect={() => closeAndRun(action.run)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-stone-800 aria-selected:bg-[#EDF2EA] aria-selected:text-[#2F4029]"
                >
                  <Icon className="h-4 w-4 shrink-0 text-stone-500" />
                  <span>{action.label}</span>
                </Command.Item>
              );
            })}
          </Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
