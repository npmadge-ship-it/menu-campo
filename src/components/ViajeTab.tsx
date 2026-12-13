import { useState } from 'react';
import {
  BookmarkPlus,
  Calendar,
  ChevronDown,
  Copy,
  Layers,
  Lock,
  Minus,
  Moon,
  MoreHorizontal,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import {
  QUICK_MEAL_TAGS,
  type CatalogItem,
  type Combo,
  type IngredientEntry,
  type MealSlot,
  type MealType,
  type Trip,
} from '../types';
import {
  buildTripDays,
  formatDateRange,
  formatDayHeading,
  formatISODate,
  formatShortDay,
  parseLocalDate,
} from '../utils/dateUtils';
import { formatEntryQuantity } from '../utils/shoppingAggregator';
import { createId } from '../utils/textUtils';
import { AnimatedList } from './AnimatedList';
import { BottomSheet } from './BottomSheet';
import { ConfirmModal } from './ConfirmModal';
import { IngredientPickerModal } from './IngredientPickerModal';

type QuickTag = (typeof QUICK_MEAL_TAGS)[number];

function splitMealTag(rawTag: string): {
  badge: QuickTag | null;
  description: string;
} {
  const trimmed = rawTag.trim();
  for (const quick of QUICK_MEAL_TAGS) {
    if (trimmed === quick) {
      return { badge: quick, description: '' };
    }
    if (trimmed.startsWith(`${quick} · `)) {
      return {
        badge: quick,
        description: trimmed.slice(`${quick} · `.length).trim(),
      };
    }
  }
  return { badge: null, description: trimmed };
}

function composeMealTag(badge: QuickTag | null, description: string): string {
  const cleanDesc = description.trim();
  if (badge && cleanDesc) return `${badge} · ${cleanDesc}`;
  if (badge) return badge;
  return cleanDesc;
}

function formatDayChip(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return `${formatShortDay(dateStr)} ${dt.getDate()}`;
}

interface ViajeTabProps {
  trips: Trip[];
  activeTrip: Trip;
  catalog: CatalogItem[];
  combos: Combo[];
  shoppingMode: boolean;
  onSelectTrip: (tripId: string) => void;
  onCreateTrip: (trip: Trip) => void;
  onDuplicateTrip: (trip: Trip) => void;
  onDeleteTrip: (tripId: string) => void;
  onUpdateTrip: (updatedTrip: Trip, undoMessage?: string, previousTrip?: Trip) => void;
  onAddCatalogItems: (items: CatalogItem[]) => void;
  onSaveCombo: (combo: Combo) => void;
  onGoToCompras: () => void;
}

type PickerTarget =
  | { kind: 'meal'; dayDate: string; mealType: MealType; editing?: IngredientEntry }
  | { kind: 'extra'; editing?: IngredientEntry }
  | null;

type MealMenuTarget = { dayDate: string; mealType: MealType } | null;
type ComboApplyTarget = { dayDate: string; mealType: MealType } | null;
type SaveComboTarget = { items: IngredientEntry[]; suggestedName: string } | null;

export function ViajeTab({
  trips,
  activeTrip,
  catalog,
  combos,
  shoppingMode,
  onSelectTrip,
  onCreateTrip,
  onDuplicateTrip,
  onDeleteTrip,
  onUpdateTrip,
  onAddCatalogItems,
  onSaveCombo,
  onGoToCompras,
}: ViajeTabProps) {
  const [tripDrawerOpen, setTripDrawerOpen] = useState(false);
  const [newTripOpen, setNewTripOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [mealMenuTarget, setMealMenuTarget] = useState<MealMenuTarget>(null);
  const [comboApplyTarget, setComboApplyTarget] = useState<ComboApplyTarget>(null);
  const [saveComboTarget, setSaveComboTarget] = useState<SaveComboTarget>(null);
  const [comboNameInput, setComboNameInput] = useState('');
  const [activeDayChip, setActiveDayChip] = useState<string>(
    activeTrip.days[0]?.date ?? ''
  );

  // New trip form state
  const todayStr = formatISODate(new Date());
  const [newName, setNewName] = useState('');
  const [newStart, setNewStart] = useState(todayStr);
  const [newEnd, setNewEnd] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 2);
    return formatISODate(dt);
  });
  const [newDiners, setNewDiners] = useState(2);

  const mutateMeal = (
    dayDate: string,
    mealType: MealType,
    updater: (meal: MealSlot) => MealSlot,
    undoMessage?: string
  ) => {
    if (shoppingMode) return;
    const updatedTrip: Trip = {
      ...activeTrip,
      days: activeTrip.days.map((day) =>
        day.date === dayDate
          ? { ...day, [mealType]: updater(day[mealType]) }
          : day
      ),
      updatedAt: new Date().toISOString(),
    };
    onUpdateTrip(updatedTrip, undoMessage, undoMessage ? activeTrip : undefined);
  };

  const handleSaveIngredient = (
    entry: IngredientEntry,
    newCatalogItem?: CatalogItem
  ) => {
    if (newCatalogItem) {
      onAddCatalogItems([newCatalogItem]);
    }
    if (!pickerTarget) return;

    if (pickerTarget.kind === 'meal') {
      mutateMeal(pickerTarget.dayDate, pickerTarget.mealType, (meal) => {
        const exists = meal.ingredients.some((i) => i.id === entry.id);
        return {
          ...meal,
          ingredients: exists
            ? meal.ingredients.map((i) => (i.id === entry.id ? entry : i))
            : [...meal.ingredients, entry],
        };
      });
    } else {
      const exists = activeTrip.extras.some((i) => i.id === entry.id);
      const updatedTrip: Trip = {
        ...activeTrip,
        extras: exists
          ? activeTrip.extras.map((i) => (i.id === entry.id ? entry : i))
          : [...activeTrip.extras, entry],
        updatedAt: new Date().toISOString(),
      };
      onUpdateTrip(updatedTrip);
    }
  };

  const handleDeletePickedIngredient = (ing: IngredientEntry) => {
    if (!pickerTarget || shoppingMode) return;
    if (pickerTarget.kind === 'meal') {
      mutateMeal(
        pickerTarget.dayDate,
        pickerTarget.mealType,
        (meal) => ({
          ...meal,
          ingredients: meal.ingredients.filter((i) => i.id !== ing.id),
        }),
        `Quitado: ${ing.name}`
      );
    } else {
      const updatedTrip: Trip = {
        ...activeTrip,
        extras: activeTrip.extras.filter((i) => i.id !== ing.id),
        updatedAt: new Date().toISOString(),
      };
      onUpdateTrip(updatedTrip, `Quitado de extras: ${ing.name}`, activeTrip);
    }
  };

  const handleSaveManyIngredients = (
    entries: IngredientEntry[],
    newCatalogItems?: CatalogItem[]
  ) => {
    if (entries.length === 0 || !pickerTarget) return;
    if (newCatalogItems && newCatalogItems.length > 0) {
      onAddCatalogItems(newCatalogItems);
    }

    if (pickerTarget.kind === 'meal') {
      mutateMeal(
        pickerTarget.dayDate,
        pickerTarget.mealType,
        (meal) => ({
          ...meal,
          ingredients: [...meal.ingredients, ...entries],
        }),
        `${entries.length} ingredientes agregados`
      );
    } else {
      const updatedTrip: Trip = {
        ...activeTrip,
        extras: [...activeTrip.extras, ...entries],
        updatedAt: new Date().toISOString(),
      };
      onUpdateTrip(
        updatedTrip,
        `${entries.length} extras agregados`,
        activeTrip
      );
    }
  };

  const handleApplyCombo = (combo: Combo) => {
    if (!comboApplyTarget || shoppingMode) return;
    const newEntries: IngredientEntry[] = combo.items.map((item) => ({
      id: createId('ing'),
      ingredientId: item.ingredientId,
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      unit: item.unit,
      assignee: 'Sin asignar',
      note: item.note,
    }));
    mutateMeal(
      comboApplyTarget.dayDate,
      comboApplyTarget.mealType,
      (meal) => ({
        ...meal,
        tag: meal.tag || combo.name,
        ingredients: [...meal.ingredients, ...newEntries],
      }),
      `Combo "${combo.name}" agregado`
    );
    setComboApplyTarget(null);
  };

  const handleCreateComboSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveComboTarget || !comboNameInput.trim()) return;
    const combo: Combo = {
      id: createId('combo'),
      name: comboNameInput.trim(),
      items: saveComboTarget.items.map((ing) => ({
        ingredientId: ing.ingredientId,
        name: ing.name,
        category: ing.category,
        quantity: ing.quantity,
        unit: ing.unit,
        note: ing.note,
      })),
    };
    onSaveCombo(combo);
    setSaveComboTarget(null);
    setComboNameInput('');
  };

  const handleCreateNewTrip = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim() || 'Viaje al campo';
    const start = newStart || todayStr;
    const end = newEnd && newEnd >= start ? newEnd : start;
    const now = new Date().toISOString();
    const created: Trip = {
      id: createId('trip'),
      name: cleanName,
      startDate: start,
      endDate: end,
      defaultDiners: Math.max(1, newDiners),
      days: buildTripDays(start, end, Math.max(1, newDiners)),
      extras: [],
      quickItems: [],
      shoppingState: {},
      createdAt: now,
      updatedAt: now,
    };
    onCreateTrip(created);
    setNewTripOpen(false);
    setTripDrawerOpen(false);
    setNewName('');
  };

  const scrollToSection = (elementId: string, chipKey: string) => {
    setActiveDayChip(chipKey);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Resolve currently open meal slot for the ⋯ Bottom Sheet
  const activeMenuMeal = mealMenuTarget
    ? activeTrip.days.find((d) => d.date === mealMenuTarget.dayDate)?.[
        mealMenuTarget.mealType
      ] ?? null
    : null;
  const activeMenuParsedTag = activeMenuMeal
    ? splitMealTag(activeMenuMeal.tag)
    : { badge: null, description: '' };

  return (
    <div className="space-y-4">
      {shoppingMode && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E5EA] bg-white px-4 py-3 text-sm text-[#1C1C1E]">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 shrink-0 text-[#0051D5]" />
            <span>Menú protegido en Modo Súper.</span>
          </div>
          <button
            type="button"
            onClick={onGoToCompras}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#0051D5] px-3 text-xs font-semibold text-white"
          >
            Ir a Compras
          </button>
        </div>
      )}

      {/* Active Trip Header Card */}
      <section className="rounded-2xl border border-[#E5E5EA] bg-white p-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setTripDrawerOpen(true)}
            className="flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left active:bg-[#F2F2F7]"
          >
            <div className="min-w-0">
              <p className="text-[16px] font-bold leading-snug text-[#1C1C1E]">
                {activeTrip.name}
              </p>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-[#636366] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#007AFF]" />
                  {formatDateRange(activeTrip.startDate, activeTrip.endDate)}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#636366]" />
                  {activeTrip.defaultDiners} pers.
                </span>
              </div>
            </div>
            <ChevronDown className="h-5 w-5 shrink-0 text-[#636366]" />
          </button>

          {!shoppingMode && (
            <button
              type="button"
              onClick={() => setNewTripOpen(true)}
              aria-label="Crear nuevo viaje"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#0051D5] text-white active:bg-[#0040AD]"
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </div>
      </section>

      {/* Sticky horizontal day chips bar with smooth scroll */}
      <div
        className={`sticky z-20 -mx-3 border-b border-[#E5E5EA]/80 bg-[#F2F2F7]/90 px-3 py-1.5 backdrop-blur-md md:-mx-4 md:px-4 ${
          shoppingMode ? 'top-[94px]' : 'top-[57px]'
        }`}
      >
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {activeTrip.days.map((day) => {
            const active = activeDayChip === day.date;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => scrollToSection(`day-${day.date}`, day.date)}
                className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-xs font-semibold tabular-nums transition ${
                  active
                    ? 'border-[#0051D5] bg-[#0051D5] text-white'
                    : 'border-[#E5E5EA] bg-white text-[#3A3A3C] active:bg-[#E5E5EA]'
                }`}
              >
                {formatDayChip(day.date)}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => scrollToSection('trip-extras', 'extras')}
            className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition ${
              activeDayChip === 'extras'
                ? 'border-[#0051D5] bg-[#0051D5] text-white'
                : 'border-[#E5E5EA] bg-white text-[#3A3A3C] active:bg-[#E5E5EA]'
            }`}
          >
            Extras
          </button>
        </div>
      </div>

      {/* Days list — Day heading OUTSIDE white card, scroll-margin-top clears sticky bars */}
      <div className="space-y-5">
        {activeTrip.days.map((day) => (
          <section
            key={day.date}
            id={`day-${day.date}`}
            className="scroll-mt-36"
          >
            <h2 className="mb-1.5 px-1 text-sm font-bold uppercase tracking-wide text-[#1C1C1E]">
              {formatDayHeading(day.date)}
            </h2>

            <div className="divide-y divide-[#E5E5EA] overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white">
              {(['almuerzo', 'cena'] as MealType[]).map((mealType) => {
                const meal = day[mealType];
                const isLunch = mealType === 'almuerzo';
                const label = isLunch ? 'Almuerzo' : 'Cena';
                const { badge, description } = splitMealTag(meal.tag);

                return (
                  <div key={meal.id} className="px-3.5 py-3">
                    {/* LINE 1: Icon + Almuerzo/Cena | iOS Switch + ⋯ button */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isLunch ? (
                          <Sun
                            className={`h-4 w-4 shrink-0 ${
                              meal.enabled ? 'text-[#007AFF]' : 'text-[#AEAEB2]'
                            }`}
                          />
                        ) : (
                          <Moon
                            className={`h-4 w-4 shrink-0 ${
                              meal.enabled ? 'text-[#007AFF]' : 'text-[#AEAEB2]'
                            }`}
                          />
                        )}
                        <span
                          className={`text-[16px] font-semibold ${
                            meal.enabled ? 'text-[#1C1C1E]' : 'text-[#8E8E93]'
                          }`}
                        >
                          {label}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={meal.enabled}
                          aria-label={`${meal.enabled ? 'Apagar' : 'Activar'} ${label} del ${formatDayHeading(day.date)}`}
                          disabled={shoppingMode}
                          onClick={() =>
                            mutateMeal(
                              day.date,
                              mealType,
                              (m) => ({ ...m, enabled: !m.enabled }),
                              meal.enabled && meal.ingredients.length > 0
                                ? `${label} apagado`
                                : undefined
                            )
                          }
                          className="inline-flex min-h-[44px] min-w-[52px] items-center justify-center disabled:opacity-50"
                        >
                          <span
                            className={`flex h-[28px] w-[46px] items-center rounded-full p-0.5 transition-colors ${
                              meal.enabled ? 'bg-[#34C759]' : 'bg-[#E5E5EA]'
                            }`}
                          >
                            <span
                              className={`h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                                meal.enabled ? 'translate-x-[18px]' : 'translate-x-0'
                              }`}
                            />
                          </span>
                        </button>

                        {meal.enabled && !shoppingMode && (
                          <button
                            type="button"
                            onClick={() =>
                              setMealMenuTarget({ dayDate: day.date, mealType })
                            }
                            aria-label={`Opciones de ${label} del ${formatDayHeading(day.date)}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#636366] hover:bg-[#F2F2F7] active:bg-[#E5E5EA]"
                          >
                            <MoreHorizontal className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {meal.enabled && (
                      <div className="mt-1">
                        {/* LINE 2: Clean meal description (tap to edit) + 2p pill + optional tag badge */}
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={shoppingMode}
                            onClick={() =>
                              setMealMenuTarget({ dayDate: day.date, mealType })
                            }
                            className="flex min-h-[44px] min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-1 text-left disabled:cursor-default"
                          >
                            {badge && (
                              <span
                                className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  badge === 'Parrilla'
                                    ? 'bg-[#FFF4E5] text-[#9A3412]'
                                    : 'bg-[#E5E5EA] text-[#3A3A3C]'
                                }`}
                              >
                                {badge}
                              </span>
                            )}
                            {description ? (
                              <span className="text-[14px] leading-snug text-[#636366]">
                                {description}
                              </span>
                            ) : !badge ? (
                              <span className="text-xs text-[#8E8E93]">
                                Agregar descripción o etiqueta...
                              </span>
                            ) : null}
                          </button>

                          <button
                            type="button"
                            disabled={shoppingMode}
                            onClick={() =>
                              setMealMenuTarget({ dayDate: day.date, mealType })
                            }
                            aria-label={`Ajustar comensales (${meal.diners} personas)`}
                            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-end disabled:opacity-70"
                          >
                            <span className="rounded-full bg-[#F2F2F7] px-2.5 py-1 text-xs font-semibold text-[#3A3A3C] tabular-nums">
                              {meal.diners}p
                            </span>
                          </button>
                        </div>

                        {/* Compact, safe ingredient rows — ZERO direct X delete buttons */}
                        {meal.ingredients.length > 0 ? (
                          <AnimatedList className="mt-1.5 divide-y divide-[#E5E5EA] border-t border-[#E5E5EA]">
                            {meal.ingredients.map((ing) => {
                              const qty = formatEntryQuantity(ing.quantity, ing.unit);
                              return (
                                <li key={ing.id}>
                                  <button
                                    type="button"
                                    disabled={shoppingMode}
                                    onClick={() =>
                                      setPickerTarget({
                                        kind: 'meal',
                                        dayDate: day.date,
                                        mealType,
                                        editing: ing,
                                      })
                                    }
                                    className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2.5 text-left active:bg-[#F2F2F7] disabled:cursor-default"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="truncate text-[15px] font-medium text-[#1C1C1E]">
                                          {ing.name}
                                        </span>
                                        {ing.assignee !== 'Sin asignar' && (
                                          <span className="shrink-0 rounded-md bg-[#E5E5EA] px-1.5 py-0.5 text-[10px] font-bold text-[#3A3A3C]">
                                            {ing.assignee === 'Nicolás' ? 'N' : 'C'}
                                          </span>
                                        )}
                                      </div>
                                      {ing.note && (
                                        <p className="mt-0.5 truncate text-xs text-[#636366]">
                                          {ing.note}
                                        </p>
                                      )}
                                    </div>

                                    {qty && (
                                      <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#0051D5] tabular-nums">
                                        {qty}
                                      </span>
                                    )}
                                  </button>
                                </li>
                              );
                            })}
                          </AnimatedList>
                        ) : (
                          <p className="mt-1 border-t border-[#E5E5EA] py-2.5 text-xs text-[#8E8E93]">
                            Sin ingredientes adicionales.
                          </p>
                        )}

                        {/* Single clean footer link: + Ingrediente in #0051D5 */}
                        {!shoppingMode && (
                          <div className="border-t border-[#E5E5EA] pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setPickerTarget({
                                  kind: 'meal',
                                  dayDate: day.date,
                                  mealType,
                                })
                              }
                              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#0051D5] active:opacity-70"
                            >
                              <Plus className="h-4 w-4" />
                              Ingrediente
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Fixed Extras del viaje block — heading outside white card, zero row X buttons */}
      <section id="trip-extras" className="scroll-mt-36">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-[#1C1C1E]">
            <Sparkles className="h-4 w-4 text-[#007AFF]" />
            Extras del viaje
          </h2>
          <span className="text-xs font-semibold text-[#636366] tabular-nums">
            {activeTrip.extras.length}
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white px-3.5 py-1">
          {activeTrip.extras.length > 0 ? (
            <AnimatedList className="divide-y divide-[#E5E5EA]">
              {activeTrip.extras.map((extra) => {
                const qty = formatEntryQuantity(extra.quantity, extra.unit);
                return (
                  <li key={extra.id}>
                    <button
                      type="button"
                      disabled={shoppingMode}
                      onClick={() =>
                        setPickerTarget({ kind: 'extra', editing: extra })
                      }
                      className="flex min-h-[46px] w-full items-center justify-between gap-3 py-2.5 text-left active:bg-[#F2F2F7] disabled:cursor-default"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[15px] font-medium text-[#1C1C1E]">
                            {extra.name}
                          </span>
                          {extra.assignee !== 'Sin asignar' && (
                            <span className="shrink-0 rounded-md bg-[#E5E5EA] px-1.5 py-0.5 text-[10px] font-bold text-[#3A3A3C]">
                              {extra.assignee === 'Nicolás' ? 'N' : 'C'}
                            </span>
                          )}
                        </div>
                        {extra.note && (
                          <p className="mt-0.5 truncate text-xs text-[#636366]">
                            {extra.note}
                          </p>
                        )}
                      </div>

                      {qty && (
                        <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#0051D5] tabular-nums">
                          {qty}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </AnimatedList>
          ) : (
            <p className="py-3 text-xs text-[#636366]">
              Desayunos, bebidas, hielo, chimichurri, carbón o piqueos.
            </p>
          )}

          {!shoppingMode && (
            <div className="border-t border-[#E5E5EA] py-1">
              <button
                type="button"
                onClick={() => setPickerTarget({ kind: 'extra' })}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#0051D5] active:opacity-70"
              >
                <Plus className="h-4 w-4" />
                Agregar extra
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Meal Options Bottom Sheet (⋯): Diners, Tags, Description, Combos */}
      <BottomSheet
        open={mealMenuTarget !== null && activeMenuMeal !== null}
        title={
          mealMenuTarget
            ? `${mealMenuTarget.mealType === 'almuerzo' ? 'Almuerzo' : 'Cena'} · ${formatDayHeading(mealMenuTarget.dayDate)}`
            : ''
        }
        onClose={() => setMealMenuTarget(null)}
      >
        {mealMenuTarget && activeMenuMeal && (
          <div className="space-y-4">
            {/* Diners adjustment */}
            <div className="flex items-center justify-between rounded-2xl border border-[#E5E5EA] bg-[#F2F2F7] px-4 py-2.5">
              <span className="text-sm font-semibold text-[#1C1C1E]">
                Comensales
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeMenuMeal.diners <= 1}
                  onClick={() =>
                    mutateMeal(
                      mealMenuTarget.dayDate,
                      mealMenuTarget.mealType,
                      (m) => ({ ...m, diners: Math.max(1, m.diners - 1) })
                    )
                  }
                  aria-label="Reducir comensales"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E5E5EA] bg-white text-[#1C1C1E] disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[40px] text-center text-base font-bold text-[#1C1C1E] tabular-nums">
                  {activeMenuMeal.diners}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    mutateMeal(
                      mealMenuTarget.dayDate,
                      mealMenuTarget.mealType,
                      (m) => ({ ...m, diners: Math.min(30, m.diners + 1) })
                    )
                  }
                  aria-label="Aumentar comensales"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E5E5EA] bg-white text-[#1C1C1E]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Quick Tag Badges */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wide text-[#636366]">
                Etiqueta rápida
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {QUICK_MEAL_TAGS.map((quickTag) => {
                  const active = activeMenuParsedTag.badge === quickTag;
                  return (
                    <button
                      key={quickTag}
                      type="button"
                      onClick={() => {
                        const nextBadge = active ? null : quickTag;
                        mutateMeal(
                          mealMenuTarget.dayDate,
                          mealMenuTarget.mealType,
                          (m) => ({
                            ...m,
                            tag: composeMealTag(
                              nextBadge,
                              splitMealTag(m.tag).description
                            ),
                          })
                        );
                      }}
                      className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition ${
                        active
                          ? quickTag === 'Parrilla'
                            ? 'border-[#FDBA74] bg-[#FFF4E5] text-[#9A3412]'
                            : 'border-[#0051D5] bg-[#0051D5] text-white'
                          : 'border-[#E5E5EA] bg-white text-[#3A3A3C]'
                      }`}
                    >
                      {quickTag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editable Meal Title / Description */}
            <div>
              <label
                htmlFor="meal-desc-input"
                className="block text-xs font-bold uppercase tracking-wide text-[#636366]"
              >
                Plato o nota del turno
              </label>
              <input
                id="meal-desc-input"
                type="text"
                maxLength={100}
                placeholder="Ej. Pollo a la plancha, papas y ensalada..."
                value={activeMenuParsedTag.description}
                onChange={(e) => {
                  const nextDesc = e.target.value;
                  mutateMeal(
                    mealMenuTarget.dayDate,
                    mealMenuTarget.mealType,
                    (m) => ({
                      ...m,
                      tag: composeMealTag(splitMealTag(m.tag).badge, nextDesc),
                    })
                  );
                }}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-3.5 text-base text-[#1C1C1E] focus:border-[#007AFF] focus:outline-none"
              />
            </div>

            {/* Combos Actions */}
            <div className="space-y-2 border-t border-[#E5E5EA] pt-4">
              <button
                type="button"
                onClick={() => {
                  const target = mealMenuTarget;
                  setMealMenuTarget(null);
                  setComboApplyTarget(target);
                }}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[#E5E5EA] bg-[#F2F2F7] px-4 text-sm font-semibold text-[#1C1C1E] active:bg-[#E5E5EA]"
              >
                <Layers className="h-5 w-5 text-[#0051D5]" />
                Usar combo guardado
              </button>

              {activeMenuMeal.ingredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const itemsToSave = activeMenuMeal.ingredients;
                    const suggested =
                      activeMenuParsedTag.description ||
                      activeMenuParsedTag.badge ||
                      'Combo favorito';
                    setMealMenuTarget(null);
                    setSaveComboTarget({
                      items: itemsToSave,
                      suggestedName: suggested,
                    });
                    setComboNameInput(suggested);
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[#E5E5EA] bg-[#F2F2F7] px-4 text-sm font-semibold text-[#1C1C1E] active:bg-[#E5E5EA]"
                >
                  <BookmarkPlus className="h-5 w-5 text-[#0051D5]" />
                  Guardar como combo
                </button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Ingredient Picker Modal (1-box + multiline WhatsApp paste + safe delete on edit) */}
      <IngredientPickerModal
        open={pickerTarget !== null}
        title={
          pickerTarget?.editing
            ? 'Editar ingrediente'
            : pickerTarget?.kind === 'extra'
              ? 'Agregar extra del viaje'
              : 'Agregar ingrediente'
        }
        catalog={catalog}
        initialEntry={pickerTarget?.editing ?? null}
        onSave={handleSaveIngredient}
        onSaveMany={handleSaveManyIngredients}
        onDelete={pickerTarget?.editing ? handleDeletePickedIngredient : undefined}
        onClose={() => setPickerTarget(null)}
      />

      {/* Trip Selector / Manager Sheet */}
      <BottomSheet
        open={tripDrawerOpen}
        title="Mis viajes"
        onClose={() => setTripDrawerOpen(false)}
      >
        <div className="space-y-2">
          {trips.map((trip) => {
            const isActive = trip.id === activeTrip.id;
            return (
              <button
                key={trip.id}
                type="button"
                onClick={() => {
                  onSelectTrip(trip.id);
                  setActiveDayChip(trip.days[0]?.date ?? '');
                  setTripDrawerOpen(false);
                }}
                className={`flex min-h-[56px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left ${
                  isActive
                    ? 'border-[#007AFF] bg-[#007AFF]/8'
                    : 'border-[#E5E5EA] bg-white active:bg-[#F2F2F7]'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1C1C1E]">
                    {trip.name}
                  </p>
                  <p className="text-xs text-[#636366] tabular-nums">
                    {formatDateRange(trip.startDate, trip.endDate)} ·{' '}
                    {trip.days.length} días
                  </p>
                </div>
                {isActive && (
                  <span className="shrink-0 rounded-full bg-[#0051D5] px-2.5 py-1 text-[11px] font-bold text-white">
                    Activo
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!shoppingMode && (
          <div className="mt-5 grid grid-cols-1 gap-2 border-t border-[#E5E5EA] pt-4">
            <button
              type="button"
              onClick={() => {
                setTripDrawerOpen(false);
                setNewTripOpen(true);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0051D5] px-4 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Nuevo viaje
            </button>

            <button
              type="button"
              onClick={() => {
                onDuplicateTrip(activeTrip);
                setTripDrawerOpen(false);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#E5E5EA] bg-[#F2F2F7] px-4 text-sm font-semibold text-[#1C1C1E] active:bg-[#E5E5EA]"
            >
              <Copy className="h-4 w-4" />
              Duplicar viaje (sin tachados)
            </button>

            <button
              type="button"
              disabled={trips.length <= 1}
              onClick={() => {
                setTripDrawerOpen(false);
                setDeleteConfirmOpen(true);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              {trips.length <= 1
                ? 'Crea otro viaje para poder eliminar este'
                : `Eliminar "${activeTrip.name}"`}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* New Trip Sheet */}
      <BottomSheet
        open={newTripOpen}
        title="Nuevo viaje"
        onClose={() => setNewTripOpen(false)}
      >
        <form onSubmit={handleCreateNewTrip} className="space-y-4">
          <div>
            <label
              htmlFor="trip-name-input"
              className="block text-sm font-semibold text-[#1C1C1E]"
            >
              Nombre del viaje
            </label>
            <input
              id="trip-name-input"
              type="text"
              required
              placeholder="Ej. Finde largo enero"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-3.5 text-base text-[#1C1C1E] focus:border-[#007AFF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="trip-start-input"
                className="block text-sm font-semibold text-[#1C1C1E]"
              >
                Inicio
              </label>
              <input
                id="trip-start-input"
                type="date"
                required
                value={newStart}
                onChange={(e) => {
                  setNewStart(e.target.value);
                  if (e.target.value > newEnd) setNewEnd(e.target.value);
                }}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-2.5 text-base text-[#1C1C1E]"
              />
            </div>
            <div>
              <label
                htmlFor="trip-end-input"
                className="block text-sm font-semibold text-[#1C1C1E]"
              >
                Fin
              </label>
              <input
                id="trip-end-input"
                type="date"
                required
                min={newStart}
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-2.5 text-base text-[#1C1C1E]"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#1C1C1E]">
              Comensales por defecto
            </span>
            <div className="mt-1.5 inline-flex items-center rounded-xl border border-[#E5E5EA] bg-[#F2F2F7]">
              <button
                type="button"
                onClick={() => setNewDiners((d) => Math.max(1, d - 1))}
                aria-label="Restar comensal"
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center text-[#1C1C1E]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[48px] text-center text-base font-bold text-[#1C1C1E] tabular-nums">
                {newDiners}
              </span>
              <button
                type="button"
                onClick={() => setNewDiners((d) => Math.min(30, d + 1))}
                aria-label="Sumar comensal"
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center text-[#1C1C1E]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#0051D5] text-base font-semibold text-white active:bg-[#0040AD]"
          >
            Crear viaje
          </button>
        </form>
      </BottomSheet>

      {/* Apply Combo Sheet */}
      <BottomSheet
        open={comboApplyTarget !== null}
        title="Usar combo frecuente"
        onClose={() => setComboApplyTarget(null)}
      >
        {combos.length === 0 ? (
          <p className="text-sm text-[#636366]">
            Aún no tienes combos guardados. Puedes crear uno desde cualquier comida o en la pestaña Base.
          </p>
        ) : (
          <div className="space-y-2.5">
            {combos.map((combo) => (
              <button
                key={combo.id}
                type="button"
                onClick={() => handleApplyCombo(combo)}
                className="w-full rounded-2xl border border-[#E5E5EA] bg-[#F2F2F7] p-3.5 text-left active:bg-[#E5E5EA]"
              >
                <p className="text-sm font-bold text-[#1C1C1E]">{combo.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#636366] tabular-nums">
                  {combo.items
                    .map((i) => {
                      const q = formatEntryQuantity(i.quantity, i.unit);
                      return q ? `${i.name} (${q})` : i.name;
                    })
                    .join(' · ')}
                </p>
              </button>
            ))}
          </div>
        )}
      </BottomSheet>

      {/* Save As Combo Sheet */}
      <BottomSheet
        open={saveComboTarget !== null}
        title="Guardar como combo"
        onClose={() => setSaveComboTarget(null)}
      >
        {saveComboTarget && (
          <form onSubmit={handleCreateComboSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="combo-name-input"
                className="block text-sm font-semibold text-[#1C1C1E]"
              >
                Nombre del combo
              </label>
              <input
                id="combo-name-input"
                type="text"
                required
                autoFocus
                placeholder={saveComboTarget.suggestedName}
                value={comboNameInput}
                onChange={(e) => setComboNameInput(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D1D1D6] bg-white px-3.5 text-base text-[#1C1C1E]"
              />
            </div>
            <p className="text-xs text-[#636366]">
              Guardará {saveComboTarget.items.length} ingredientes para insertarlos en 1 toque.
            </p>
            <button
              type="submit"
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#0051D5] text-base font-semibold text-white"
            >
              Guardar combo
            </button>
          </form>
        )}
      </BottomSheet>

      {/* Delete Trip Confirmation Modal */}
      <ConfirmModal
        open={deleteConfirmOpen}
        title={`¿Eliminar "${activeTrip.name}"?`}
        description="Se borrarán todas las comidas, extras y lista de compras de este viaje. Esta acción no se puede deshacer."
        confirmLabel="Eliminar viaje"
        destructive
        onConfirm={() => {
          setDeleteConfirmOpen(false);
          onDeleteTrip(activeTrip.id);
        }}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </div>
  );
}
