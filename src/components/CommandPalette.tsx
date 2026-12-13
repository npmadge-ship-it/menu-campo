import { useEffect, useMemo, useState } from 'react';
import { Command } from 'cmdk';
import {
  ArrowUpDown,
  CalendarDays,
  Copy,
  FileText,
  Lock,
  Package,
  Plus,
  Search,
  Share2,
  ShoppingCart,
  Utensils,
} from 'lucide-react';
import type {
  ActiveTab,
  CatalogItem,
  IngredientEntry,
  MealType,
  Trip,
} from '../types';
import { formatShortDay, parseLocalDate } from '../utils/dateUtils';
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
  onOpenAiPlanner: () => void;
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
  onOpenAiPlanner,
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

  // All active meal slots across the entire trip (no slice(0, 3) cap)
  const activeMeals = useMemo<ActiveMealTarget[]>(() => {
    const slots: ActiveMealTarget[] = [];
    for (const day of activeTrip.days) {
      const dt = parseLocalDate(day.date);
      const prefix = `${formatShortDay(day.date)} ${dt.getDate()}`;
      if (day.almuerzo.enabled) {
        slots.push({
          dayDate: day.date,
          mealType: 'almuerzo',
          label: `${prefix} · Almuerzo`,
        });
      }
      if (day.cena.enabled) {
        slots.push({
          dayDate: day.date,
          mealType: 'cena',
          label: `${prefix} · Cena`,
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

  const actions = useMemo<QuickActionDef[]>(() => {
    const list: QuickActionDef[] = [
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
        label: 'Ir a Base (Básicos, Catálogo y Platos)',
        keywords: 'base basicos catalogo combos platos ingredientes',
        icon: Package,
        run: () => onSelectTab('base'),
      },
      {
        id: 'toggle-shopping-mode',
        label: shoppingMode
          ? 'Desactivar Modo Súper'
          : 'Activar Modo Súper (pantalla activa)',
        keywords: 'modo super compras bloquear pantalla despierta',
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
    ];

    if (!shoppingMode) {
      list.unshift({
        id: 'plan-with-text',
        label: 'Planear con texto',
        keywords: 'planear texto dictado asistente gemini menu ia',
        icon: FileText,
        run: onOpenAiPlanner,
      });
    }

    return list;
  }, [
    activeTrip.name,
    shoppingMode,
    onSelectTab,
    onToggleShoppingMode,
    onOpenAisleOrder,
    onOpenAiPlanner,
    onCopyWhatsApp,
    onDuplicateTrip,
  ]);

  const visibleActions = useMemo(() => {
    if (!query.trim()) return actions;
    return fuzzySearchItems(
      actions,
      query,
      (a) => `${a.label} ${a.keywords}`,
      6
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
      overlayClassName="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px]"
      contentClassName="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl border border-black/[0.08] bg-white shadow-2xl"
    >
      <div className="flex items-center gap-2.5 border-b border-black/[0.06] px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-[#575A55]" aria-hidden="true" />
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder='Escribe "400g pollo" o busca una acción...'
          className="w-full bg-transparent text-base text-[#1B1E1C] placeholder:text-[#575A55] focus:outline-none"
        />
        <kbd className="hidden rounded-md border border-black/10 bg-[#F4F2EC] px-1.5 py-0.5 text-[11px] font-semibold text-[#575A55] sm:inline-block">
          ESC
        </kbd>
      </div>

      <Command.List className="max-h-[60vh] overflow-y-auto p-2">
        <Command.Empty className="py-8 text-center text-sm text-[#575A55]">
          Sin resultados para &ldquo;{query}&rdquo;
        </Command.Empty>

        {/* Direct 1-box ingredient actions when user typed an ingredient */}
        {parsed && (
          <Command.Group
            heading="Agregar rápido"
            className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-[#575A55]"
          >
            <Command.Item
              value={`add-compras-${parsedSummary}`}
              onSelect={() =>
                closeAndRun(() =>
                  onQuickAddToCompras(parsedToIngredientEntry(parsed))
                )
              }
              className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-[#1B1E1C] aria-selected:bg-[#1E5631]/10 aria-selected:text-[#1E5631]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <ShoppingCart className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
                <span className="truncate font-semibold tabular-nums">
                  Agregar a Compras: {parsedSummary}
                </span>
              </span>
              <span className="shrink-0 text-xs text-[#575A55]">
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
                className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-[#1B1E1C] aria-selected:bg-[#1E5631]/10 aria-selected:text-[#1E5631]"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Plus className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
                  <span className="truncate font-medium tabular-nums">
                    Agregar a Extras del viaje: {parsedSummary}
                  </span>
                </span>
              </Command.Item>
            )}

            {!shoppingMode &&
              activeMeals.map((slot) => (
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
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#1B1E1C] aria-selected:bg-[#1E5631]/10 aria-selected:text-[#1E5631]"
                >
                  <Utensils className="h-4 w-4 shrink-0 text-[#575A55]" aria-hidden="true" />
                  <span className="truncate tabular-nums">
                    Agregar a <strong>{slot.label}</strong>: {parsedSummary}
                  </span>
                </Command.Item>
              ))}
          </Command.Group>
        )}

        {/* Catalog fuzzy suggestions */}
        {catalogSuggestions.length > 0 && (
          <Command.Group
            heading="Catálogo"
            className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-[#575A55]"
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
                className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-[#1B1E1C] aria-selected:bg-[#F4F2EC]"
              >
                <span className="flex items-center gap-2">
                  <Plus className="h-3.5 w-3.5 text-[#1E5631]" aria-hidden="true" />
                  <span>{item.name}</span>
                </span>
                <span className="text-xs text-[#575A55]">
                  {item.category} · {item.defaultUnit}
                </span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {/* Navigation & App Actions */}
        {visibleActions.length > 0 && (
          <Command.Group
            heading="Acciones"
            className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-[#575A55]"
          >
            {visibleActions.map((action) => {
              const Icon = action.icon;
              return (
                <Command.Item
                  key={action.id}
                  value={action.id}
                  onSelect={() => closeAndRun(action.run)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#1B1E1C] aria-selected:bg-[#1E5631]/10 aria-selected:text-[#1E5631]"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#575A55]" aria-hidden="true" />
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
