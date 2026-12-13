import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  BookmarkPlus,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eraser,
  FileText,
  Info,
  Lock,
  Minus,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import {
  QUICK_MEAL_TAGS,
  type CatalogItem,
  type Combo,
  type IngredientEntry,
  type MealRecipe,
  type MealSlot,
  type MealType,
  type QuickMealTag,
  type Trip,
  type TripDay,
} from '../types';
import { cloneRecipe } from '../data/seedData';
import {
  formatComboMealTag,
  scaleComboItems,
} from '../utils/comboScaling';
import {
  buildTripDays,
  formatDateRange,
  formatDayHeading,
  formatISODate,
  formatShortDay,
  generateDateRange,
  parseLocalDate,
} from '../utils/dateUtils';
import { fuzzySearchItems } from '../utils/fuzzySearch';
import { formatEntryQuantity } from '../utils/shoppingAggregator';
import { createId } from '../utils/textUtils';
import { AnimatedList } from './AnimatedList';
import { BottomSheet } from './BottomSheet';
import { ConfirmModal } from './ConfirmModal';
import { IngredientPickerModal } from './IngredientPickerModal';
import { RecipeSheet } from './RecipeSheet';

function splitMealTag(rawTag: string): {
  badge: QuickMealTag | null;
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

function composeMealTag(badge: QuickMealTag | null, description: string): string {
  const cleanDesc = description.trim();
  if (badge && cleanDesc) return `${badge} · ${cleanDesc}`;
  if (badge) return badge;
  return cleanDesc;
}

function formatDayChip(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return `${formatShortDay(dateStr)} ${dt.getDate()}`;
}

/**
 * Updates trip days preserving existing day meals even when the start date shifts
 * or the trip length grows/shrinks.
 */
function resizeOrShiftTripDays(
  existingDays: TripDay[],
  newStartDate: string,
  newEndDate: string,
  defaultDiners: number
): TripDay[] {
  const targetDates = generateDateRange(newStartDate, newEndDate);
  const startChanged = existingDays[0]?.date !== newStartDate;

  if (!startChanged) {
    return buildTripDays(newStartDate, newEndDate, defaultDiners, existingDays);
  }

  return targetDates.map((date, idx) => {
    const existing = existingDays[idx];
    if (existing) {
      return {
        ...existing,
        date,
      };
    }
    return {
      date,
      almuerzo: {
        id: createId('meal'),
        type: 'almuerzo',
        enabled: true,
        diners: defaultDiners,
        tag: '',
        ingredients: [],
      },
      cena: {
        id: createId('meal'),
        type: 'cena',
        enabled: true,
        diners: defaultDiners,
        tag: '',
        ingredients: [],
      },
    };
  });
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
  onOpenAiPlanner: () => void;
  onGoToCompras: () => void;
}

type PickerTarget =
  | { kind: 'meal'; dayDate: string; mealType: MealType; editing?: IngredientEntry }
  | { kind: 'extra'; editing?: IngredientEntry }
  | null;

type MealMenuTarget = { dayDate: string; mealType: MealType } | null;
type PresetDishTarget = { dayDate: string; mealType: MealType } | null;
type RecipeTarget = { dayDate: string; mealType: MealType } | null;
type SaveComboTarget = {
  items: IngredientEntry[];
  suggestedName: string;
  tag?: QuickMealTag;
  baseDiners: number;
  recipe?: MealRecipe;
} | null;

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
  onOpenAiPlanner,
  onGoToCompras,
}: ViajeTabProps) {
  const [tripDrawerOpen, setTripDrawerOpen] = useState(false);
  const [newTripOpen, setNewTripOpen] = useState(false);
  const [editTripOpen, setEditTripOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [mealMenuTarget, setMealMenuTarget] = useState<MealMenuTarget>(null);
  const [presetDishTarget, setPresetDishTarget] = useState<PresetDishTarget>(null);
  const [recipeTarget, setRecipeTarget] = useState<RecipeTarget>(null);
  const [generalNotesOpen, setGeneralNotesOpen] = useState(false);
  const [presetQuery, setPresetQuery] = useState('');
  const [saveComboTarget, setSaveComboTarget] = useState<SaveComboTarget>(null);
  const [comboNameInput, setComboNameInput] = useState('');
  const [activeDayChip, setActiveDayChip] = useState<string>(
    activeTrip.days[0]?.date ?? ''
  );

  // Scroll-spy lock during programmatic smooth scroll
  const programmaticScrollTimerRef = useRef<number | null>(null);
  const isProgrammaticScrollRef = useRef(false);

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

  // Edit trip form state
  const [editTripName, setEditTripName] = useState('');
  const [editTripStart, setEditTripStart] = useState('');
  const [editTripEnd, setEditTripEnd] = useState('');
  const [editTripDiners, setEditTripDiners] = useState(2);

  // Keep activeDayChip valid when switching trips
  useEffect(() => {
    const valid = activeTrip.days.some((d) => d.date === activeDayChip);
    if (!valid && activeDayChip !== 'extras') {
      setActiveDayChip(activeTrip.days[0]?.date ?? '');
    }
  }, [activeTrip.id, activeTrip.days, activeDayChip]);

  // Real IntersectionObserver scroll-spy for sticky day chips
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const sectionEls = Array.from(
      document.querySelectorAll<HTMLElement>('[data-day-section]')
    );
    if (sectionEls.length === 0) return;

    const visibleRatios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const key = entry.target.getAttribute('data-day-section');
          if (!key) continue;
          if (entry.isIntersecting) {
            visibleRatios.set(key, entry.intersectionRatio);
          } else {
            visibleRatios.delete(key);
          }
        }

        if (isProgrammaticScrollRef.current) return;

        // Pick the earliest visible section in DOM order that intersects top zone
        for (const el of sectionEls) {
          const key = el.getAttribute('data-day-section');
          if (key && visibleRatios.has(key)) {
            setActiveDayChip(key);
            break;
          }
        }
      },
      {
        rootMargin: '-112px 0px -58% 0px',
        threshold: [0, 0.1, 0.5],
      }
    );

    sectionEls.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      if (programmaticScrollTimerRef.current !== null) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
    };
  }, [activeTrip.id, activeTrip.days.length]);

  const filteredPresetCombos = useMemo(() => {
    if (!presetQuery.trim()) return combos;
    return fuzzySearchItems(
      combos,
      presetQuery,
      (c) => `${c.name} ${c.tag ?? ''} ${c.items.map((i) => i.name).join(' ')}`,
      combos.length
    ).map((r) => r.item);
  }, [combos, presetQuery]);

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

  /**
   * 1-tap preset dish selector: replaces the slot content and scales quantities
   * cleanly for the slot's current diners (without splitting packages), with Undo.
   */
  const handleApplyPresetDish = (combo: Combo) => {
    if (!presetDishTarget || shoppingMode) return;
    const targetDay = activeTrip.days.find((d) => d.date === presetDishTarget.dayDate);
    const targetMeal = targetDay?.[presetDishTarget.mealType];
    const diners = targetMeal?.diners ?? activeTrip.defaultDiners;
    const scaled = scaleComboItems(combo.items, diners, combo.baseDiners ?? 2);

    const newEntries: IngredientEntry[] = scaled.map((item) => ({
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
      presetDishTarget.dayDate,
      presetDishTarget.mealType,
      (meal) => ({
        ...meal,
        enabled: true,
        tag: formatComboMealTag(combo),
        ingredients: newEntries,
        recipe: cloneRecipe(combo.recipe),
      }),
      `Plato aplicado: ${combo.name}`
    );
    setPresetDishTarget(null);
    setPresetQuery('');
  };

  const handleTogglePrepTask = (dayDate: string, taskId: string) => {
    const updatedTrip: Trip = {
      ...activeTrip,
      days: activeTrip.days.map((day) =>
        day.date === dayDate
          ? {
              ...day,
              prepTasks: (day.prepTasks ?? []).map((task) =>
                task.id === taskId ? { ...task, done: !task.done } : task
              ),
            }
          : day
      ),
      updatedAt: new Date().toISOString(),
    };
    onUpdateTrip(updatedTrip);
  };

  const handleSaveMealRecipe = (
    dayDate: string,
    mealType: MealType,
    recipe: MealRecipe | undefined
  ) => {
    mutateMeal(
      dayDate,
      mealType,
      (meal) => ({
        ...meal,
        recipe,
      }),
      recipe ? 'Receta actualizada' : 'Receta quitada'
    );
  };

  const handleCreateComboSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveComboTarget || !comboNameInput.trim()) return;
    const combo: Combo = {
      id: createId('combo'),
      name: comboNameInput.trim(),
      tag: saveComboTarget.tag,
      baseDiners: saveComboTarget.baseDiners,
      items: saveComboTarget.items.map((ing) => ({
        ingredientId: ing.ingredientId,
        name: ing.name,
        category: ing.category,
        quantity: ing.quantity,
        unit: ing.unit,
        note: ing.note,
      })),
      ...(saveComboTarget.recipe ? { recipe: cloneRecipe(saveComboTarget.recipe) } : {}),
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

  const openEditTripSheet = () => {
    setEditTripName(activeTrip.name);
    setEditTripStart(activeTrip.startDate);
    setEditTripEnd(activeTrip.endDate);
    setEditTripDiners(activeTrip.defaultDiners);
    setTripDrawerOpen(false);
    setEditTripOpen(true);
  };

  const handleSaveEditTrip = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editTripName.trim() || activeTrip.name;
    const start = editTripStart || activeTrip.startDate;
    const end = editTripEnd && editTripEnd >= start ? editTripEnd : start;
    const diners = Math.max(1, editTripDiners);
    const updatedDays = resizeOrShiftTripDays(
      activeTrip.days,
      start,
      end,
      diners
    );

    const updatedTrip: Trip = {
      ...activeTrip,
      name: cleanName,
      startDate: start,
      endDate: end,
      defaultDiners: diners,
      days: updatedDays,
      updatedAt: new Date().toISOString(),
    };
    onUpdateTrip(updatedTrip, 'Viaje actualizado', activeTrip);
    setEditTripOpen(false);
  };

  const scrollToSection = (elementId: string, chipKey: string) => {
    setActiveDayChip(chipKey);
    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current !== null) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
      programmaticScrollTimerRef.current = null;
    }, 650);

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

  const activeRecipeMeal = recipeTarget
    ? activeTrip.days.find((d) => d.date === recipeTarget.dayDate)?.[
        recipeTarget.mealType
      ] ?? null
    : null;
  const activeRecipeParsedTag = activeRecipeMeal
    ? splitMealTag(activeRecipeMeal.tag)
    : { badge: null, description: '' };

  const extrasSection = (
    <section
      id="trip-extras"
      data-day-section="extras"
      className="scroll-mt-28 lg:sticky lg:top-[108px]"
    >
      <div className="mb-1.5 flex items-center justify-between px-1">
        <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[#575A55]">
          Extras del viaje
        </h2>
        <span className="text-xs font-semibold text-[#575A55] tabular-nums">
          {activeTrip.extras.length}
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-4 py-1">
        {activeTrip.extras.length > 0 && (
          <AnimatedList>
            {activeTrip.extras.map((extra, idx) => {
              const qty = formatEntryQuantity(extra.quantity, extra.unit);
              return (
                <li
                  key={extra.id}
                  className={idx > 0 ? 'border-t border-black/[0.06]' : ''}
                >
                  <button
                    type="button"
                    disabled={shoppingMode}
                    onClick={() =>
                      setPickerTarget({ kind: 'extra', editing: extra })
                    }
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2.5 text-left active:bg-black/[0.03] disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[15px] font-medium text-[#1B1E1C]">
                          {extra.name}
                        </span>
                        {extra.assignee !== 'Sin asignar' && (
                          <span className="shrink-0 text-[11px] font-semibold uppercase text-[#575A55]">
                            · {extra.assignee === 'Nicolás' ? 'N' : 'C'}
                          </span>
                        )}
                      </div>
                      {extra.note && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-[#575A55]">
                          {extra.note}
                        </p>
                      )}
                    </div>

                    {qty && (
                      <span className="shrink-0 whitespace-nowrap text-[14px] font-medium text-[#575A55] tabular-nums">
                        {qty}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </AnimatedList>
        )}

        {!shoppingMode && (
          <div
            className={
              activeTrip.extras.length > 0
                ? 'border-t border-black/[0.06]'
                : ''
            }
          >
            <button
              type="button"
              onClick={() => setPickerTarget({ kind: 'extra' })}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1E5631] active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Extra
            </button>
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div className="space-y-4">
      {shoppingMode && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-4 py-3 text-sm text-[#1B1E1C]">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
            <span>Menú protegido en Modo Súper.</span>
          </div>
          <button
            type="button"
            onClick={onGoToCompras}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#1E5631] px-3.5 text-xs font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            Ir a Compras
          </button>
        </div>
      )}

      {/* Ultra Clean Trip Header */}
      <section className="flex flex-wrap items-start justify-between gap-2 px-0.5">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-bold leading-tight text-[#1B1E1C]">
            {activeTrip.name}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#575A55] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDateRange(activeTrip.startDate, activeTrip.endDate)}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {activeTrip.defaultDiners} personas
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!shoppingMode && (
            <button
              type="button"
              onClick={onOpenAiPlanner}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#1E5631] hover:bg-[#1E5631]/8 active:bg-[#1E5631]/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Planear con texto</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setTripDrawerOpen(true)}
            aria-label="Opciones del viaje"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-black/[0.06] bg-white text-[#575A55] hover:text-[#1B1E1C] active:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Discreet collapsible general kitchen rule (e.g. chicken thawing) */}
      {activeTrip.generalNotes && activeTrip.generalNotes.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)]">
          <button
            type="button"
            aria-expanded={generalNotesOpen}
            onClick={() => setGeneralNotesOpen((v) => !v)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2 text-left text-xs font-semibold text-[#575A55] active:bg-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <Info className="h-3.5 w-3.5 shrink-0 text-[#1E5631]" aria-hidden="true" />
              <span className="truncate text-[#1B1E1C]">
                Regla de cocina · Pechuga descongelada (24 h refri)
              </span>
            </span>
            {generalNotesOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#575A55]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#575A55]" aria-hidden="true" />
            )}
          </button>
          {generalNotesOpen && (
            <div className="space-y-1.5 border-t border-black/[0.06] px-4 py-2.5 text-xs leading-relaxed text-[#575A55]">
              {activeTrip.generalNotes.map((note, idx) => (
                <p key={idx}>{note}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sticky horizontal day chips bar with scroll-spy + aria-current */}
      <div className="sticky top-12 z-20 -mx-3 border-b border-[#1B1E1C]/[0.09] bg-[#ECEAE4]/94 px-3 py-1.5 backdrop-blur-md md:-mx-5 md:px-5">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {activeTrip.days.map((day, idx) => {
            const active = activeDayChip === day.date;
            return (
              <button
                key={day.date}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => scrollToSection(`day-${day.date}`, day.date)}
                className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-xs font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-1 ${
                  active
                    ? 'border-[#1E5631] bg-[#1E5631] text-white'
                    : 'border-[#1B1E1C]/[0.09] bg-white text-[#575A55] hover:text-[#1B1E1C] active:bg-black/[0.05]'
                }`}
              >
                D{idx + 1} · {formatDayChip(day.date)}
              </button>
            );
          })}
          <button
            type="button"
            aria-current={activeDayChip === 'extras' ? 'true' : undefined}
            onClick={() => scrollToSection('trip-extras', 'extras')}
            className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-1 lg:hidden ${
              activeDayChip === 'extras'
                ? 'border-[#1E5631] bg-[#1E5631] text-white'
                : 'border-[#1B1E1C]/[0.09] bg-white text-[#575A55] hover:text-[#1B1E1C] active:bg-black/[0.05]'
            }`}
          >
            Extras
          </button>
        </div>
      </div>

      {/* Main content: 1 column on mobile/tablet, 2 columns (Days + sticky Extras) on lg+ */}
      <div className="space-y-8 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-6 lg:space-y-0">
        {/* Days column — generous chapter separation between days */}
        <div className="space-y-9">
          {activeTrip.days.map((day, dayIdx) => {
            const prepTasks = day.prepTasks ?? [];
            const prepDoneCount = prepTasks.filter((t) => t.done).length;
            const hasGrill =
              splitMealTag(day.almuerzo.tag).badge === 'Parrilla' ||
              splitMealTag(day.cena.tag).badge === 'Parrilla';

            return (
              <section
                key={day.date}
                id={`day-${day.date}`}
                data-day-section={day.date}
                className={`scroll-mt-28 ${
                  dayIdx > 0 ? 'border-t border-[#1B1E1C]/[0.12] pt-6' : ''
                }`}
              >
                {/* Bold Day Chapter Header */}
                <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex shrink-0 items-center rounded-full bg-[#1E5631] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white tabular-nums">
                      Día {dayIdx + 1}
                    </span>
                    <h2 className="truncate text-[18px] font-bold tracking-tight text-[#1B1E1C]">
                      {formatDayHeading(day.date)}
                    </h2>
                  </div>

                  {hasGrill && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D97706]/25 bg-[#FBF6EC] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#92400E]">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#D97706]"
                        aria-hidden="true"
                      />
                      Parrilla
                    </span>
                  )}
                </div>

                {/* Tight internal grouping (space-y-2.5) vs wide 36px gap between days */}
                <div className="space-y-2.5">
                  {prepTasks.length > 0 && (
                    <div className="overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.1] bg-[#F4F2EC] px-4 py-2">
                      <div className="mb-0.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#575A55]">
                          Logística previa
                        </span>
                        <span className="text-[11px] font-semibold text-[#575A55] tabular-nums">
                          {prepDoneCount}/{prepTasks.length}
                        </span>
                      </div>
                      <ul className="divide-y divide-black/[0.06]">
                        {prepTasks.map((task) => (
                          <li key={task.id}>
                            <button
                              type="button"
                              aria-pressed={task.done}
                              onClick={() => handleTogglePrepTask(day.date, task.id)}
                              className="flex min-h-[44px] w-full items-center gap-2.5 py-1.5 text-left active:bg-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
                            >
                              <span
                                className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 transition ${
                                  task.done
                                    ? 'border-[#1E5631] bg-[#1E5631] text-white'
                                    : 'border-black/25 bg-white text-transparent'
                                }`}
                              >
                                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                              </span>
                              <span
                                className={`flex-1 text-[13px] leading-snug ${
                                  task.done
                                    ? 'text-[#575A55] line-through'
                                    : 'font-medium text-[#1B1E1C]'
                                }`}
                              >
                                {task.text}
                              </span>
                              {task.timing && (
                                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[#575A55]">
                                  {task.timing}
                                </span>
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(['almuerzo', 'cena'] as MealType[]).map((mealType) => {
                    const meal = day[mealType];
                    const isLunch = mealType === 'almuerzo';
                    const label = isLunch ? 'Almuerzo' : 'Cena';
                    const { badge, description } = splitMealTag(meal.tag);
                    const recipeStepCount = meal.recipe?.steps.length ?? 0;

                    return (
                      <div
                        key={meal.id}
                        className={`overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.09] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.05)] ${
                          meal.enabled ? '' : 'opacity-65'
                        }`}
                      >
                        {/* Distinct tinted meal band: warm sunlit cream for Almuerzo, cool twilight slate for Cena */}
                        <div
                          className={`flex items-center justify-between gap-2 px-4 py-1.5 ${
                            isLunch
                              ? 'bg-[#FBF6EC] text-[#92400E]'
                              : 'bg-[#EEF1F6] text-[#334155]'
                          } ${
                            meal.enabled
                              ? isLunch
                                ? 'border-b border-[#D97706]/15'
                                : 'border-b border-[#334155]/12'
                              : ''
                          }`}
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                            {isLunch ? (
                              <Sun
                                className="h-4 w-4 shrink-0 text-[#B45309]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Moon
                                className="h-4 w-4 shrink-0 text-[#334155]"
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-xs font-bold uppercase tracking-wider">
                              {label}
                            </span>
                            {meal.enabled && badge && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#575A55]">
                                {badge === 'Parrilla' && (
                                  <span
                                    className="h-1.5 w-1.5 rounded-full bg-[#D97706]"
                                    aria-hidden="true"
                                  />
                                )}
                                {badge}
                              </span>
                            )}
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
                              className="inline-flex min-h-[44px] min-w-[50px] items-center justify-center rounded-xl disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                            >
                              <span
                                className={`flex h-[26px] w-[44px] items-center rounded-full p-0.5 transition-colors ${
                                  meal.enabled ? 'bg-[#1E5631]' : 'bg-black/15'
                                }`}
                              >
                                <span
                                  className={`h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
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
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#575A55] hover:bg-black/[0.05] active:bg-black/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                              >
                                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {meal.enabled && (
                          <div className="px-4 pt-2 pb-2.5">
                            {/* Dish title (plain non-editable text) + discreet 2p hit area */}
                            <div className="flex items-center justify-between gap-2">
                              <p className="min-w-0 flex-1 text-[16px] font-semibold leading-snug text-[#1B1E1C]">
                                {description || (badge ? badge : 'Sin plato definido')}
                              </p>

                              <button
                                type="button"
                                disabled={shoppingMode}
                                onClick={() =>
                                  setMealMenuTarget({ dayDate: day.date, mealType })
                                }
                                aria-label={`Ajustar comensales (${meal.diners} personas)`}
                                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-end rounded-xl text-xs font-semibold text-[#575A55] hover:text-[#1B1E1C] disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                              >
                                <span className="rounded-md bg-[#F4F2EC] px-2 py-1 tabular-nums">
                                  {meal.diners}p
                                </span>
                              </button>
                            </div>

                            {/* Flat ingredient rows — ZERO X buttons, plain right quantity, line-clamp-2 note */}
                            {meal.ingredients.length > 0 && (
                              <AnimatedList className="mt-1 border-t border-black/[0.06]">
                                {meal.ingredients.map((ing, idx) => {
                                  const qty = formatEntryQuantity(ing.quantity, ing.unit);
                                  return (
                                    <li
                                      key={ing.id}
                                      className={
                                        idx > 0 ? 'border-t border-black/[0.06]' : ''
                                      }
                                    >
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
                                        className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2.5 text-left active:bg-black/[0.03] disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-baseline gap-1.5">
                                            <span className="text-[15px] font-medium text-[#1B1E1C]">
                                              {ing.name}
                                            </span>
                                            {ing.assignee !== 'Sin asignar' && (
                                              <span className="shrink-0 text-[11px] font-semibold uppercase text-[#575A55]">
                                                · {ing.assignee === 'Nicolás' ? 'N' : 'C'}
                                              </span>
                                            )}
                                          </div>
                                          {ing.note && (
                                            <p className="mt-0.5 line-clamp-2 text-xs text-[#575A55]">
                                              {ing.note}
                                            </p>
                                          )}
                                        </div>

                                        {qty && (
                                          <span className="shrink-0 whitespace-nowrap text-[14px] font-medium text-[#575A55] tabular-nums">
                                            {qty}
                                          </span>
                                        )}
                                      </button>
                                    </li>
                                  );
                                })}
                              </AnimatedList>
                            )}

                            {/* Meal Footer: + Plato (1-tap), + Ingrediente, and Receta (Modo Cocina) */}
                            {!shoppingMode ? (
                              <div className="mt-1 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-1">
                                <div className="flex items-center gap-4">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPresetQuery('');
                                      setPresetDishTarget({
                                        dayDate: day.date,
                                        mealType,
                                      });
                                    }}
                                    className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#1E5631] active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                                  >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    Plato
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPickerTarget({
                                        kind: 'meal',
                                        dayDate: day.date,
                                        mealType,
                                      })
                                    }
                                    className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#1E5631] active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                                  >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    Ingrediente
                                  </button>
                                </div>

                                {recipeStepCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRecipeTarget({
                                        dayDate: day.date,
                                        mealType,
                                      })
                                    }
                                    className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1E5631] tabular-nums active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                                  >
                                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                                    <span>Receta ({recipeStepCount})</span>
                                  </button>
                                )}
                              </div>
                            ) : recipeStepCount > 0 ? (
                              <div className="mt-1 border-t border-black/[0.06] pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRecipeTarget({
                                      dayDate: day.date,
                                      mealType,
                                    })
                                  }
                                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1E5631] tabular-nums active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                                >
                                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                                  <span>Ver receta ({recipeStepCount} pasos)</span>
                                </button>
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Extras del viaje column (below days on mobile, sticky sidebar on lg+) */}
        {extrasSection}
      </div>

      {/* Meal Options Bottom Sheet (⋯): Edit Title (<textarea rows={2}>), Diners, Tags, Save Dish, Clear Slot */}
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
            {/* Editable Meal Title (<textarea rows={2}>) */}
            <div>
              <label
                htmlFor="meal-desc-textarea"
                className="block text-xs font-semibold uppercase tracking-wide text-[#575A55]"
              >
                Editar título del plato
              </label>
              <textarea
                id="meal-desc-textarea"
                rows={2}
                maxLength={120}
                placeholder="Ej. Pollo a la plancha, papas doradas y ensalada"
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
                className="mt-1.5 w-full resize-none rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>

            {/* Diners adjustment */}
            <div className="flex items-center justify-between rounded-2xl bg-[#F4F2EC] px-4 py-2">
              <span className="text-sm font-semibold text-[#1B1E1C]">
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
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-black/[0.06] bg-white text-[#1B1E1C] disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[36px] text-center text-base font-bold text-[#1B1E1C] tabular-nums">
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
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-black/[0.06] bg-white text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Quick Tags */}
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-[#575A55]">
                Etiqueta
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {QUICK_MEAL_TAGS.map((quickTag) => {
                  const active = activeMenuParsedTag.badge === quickTag;
                  return (
                    <button
                      key={quickTag}
                      type="button"
                      aria-pressed={active}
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
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
                        active
                          ? 'border-[#1E5631] bg-[#1E5631] text-white'
                          : 'border-black/[0.08] bg-white text-[#1B1E1C]'
                      }`}
                    >
                      {quickTag === 'Parrilla' && !active && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#D97706]"
                          aria-hidden="true"
                        />
                      )}
                      {quickTag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Secondary slot actions */}
            <div className="space-y-2 border-t border-black/[0.06] pt-4">
              <button
                type="button"
                onClick={() => {
                  const target = mealMenuTarget;
                  setMealMenuTarget(null);
                  setRecipeTarget(target);
                }}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl bg-[#F4F2EC] px-4 text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              >
                <BookOpen className="h-4 w-4 text-[#1E5631]" aria-hidden="true" />
                {activeMenuMeal.recipe?.steps.length
                  ? `Ver / editar receta (${activeMenuMeal.recipe.steps.length} pasos)`
                  : 'Agregar receta paso a paso'}
              </button>

              {activeMenuMeal.ingredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const itemsToSave = activeMenuMeal.ingredients;
                    const suggested =
                      activeMenuParsedTag.description ||
                      activeMenuParsedTag.badge ||
                      'Plato favorito';
                    setMealMenuTarget(null);
                    setSaveComboTarget({
                      items: itemsToSave,
                      suggestedName: suggested,
                      tag: activeMenuParsedTag.badge ?? undefined,
                      baseDiners: activeMenuMeal.diners,
                      recipe: cloneRecipe(activeMenuMeal.recipe),
                    });
                    setComboNameInput(suggested);
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl bg-[#F4F2EC] px-4 text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                >
                  <BookmarkPlus className="h-4 w-4 text-[#1E5631]" aria-hidden="true" />
                  Guardar como plato frecuente
                </button>
              )}

              {(activeMenuMeal.ingredients.length > 0 || activeMenuMeal.tag || activeMenuMeal.recipe) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = mealMenuTarget;
                    setMealMenuTarget(null);
                    mutateMeal(
                      target.dayDate,
                      target.mealType,
                      (m) => ({
                        ...m,
                        tag: '',
                        ingredients: [],
                        recipe: undefined,
                      }),
                      'Turno vaciado'
                    );
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl bg-red-50 px-4 text-sm font-semibold text-red-700 active:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <Eraser className="h-4 w-4" aria-hidden="true" />
                  Vaciar turno
                </button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* 1-Tap Preset Dish Selector (+ Plato) with fuse.js search */}
      <BottomSheet
        open={presetDishTarget !== null}
        title="Elegir plato frecuente"
        subtitle={
          presetDishTarget
            ? `Se ajusta automáticamente a ${
                activeTrip.days.find((d) => d.date === presetDishTarget.dayDate)?.[
                  presetDishTarget.mealType
                ]?.diners ?? activeTrip.defaultDiners
              } personas`
            : undefined
        }
        onClose={() => {
          setPresetDishTarget(null);
          setPresetQuery('');
        }}
      >
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#575A55]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={presetQuery}
              onChange={(e) => setPresetQuery(e.target.value)}
              placeholder="Buscar plato..."
              aria-label="Buscar plato frecuente"
              className="min-h-[46px] w-full rounded-xl border border-black/10 bg-white pl-10 pr-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>

          {filteredPresetCombos.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#575A55]">
              No hay platos frecuentes que coincidan.
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
              {filteredPresetCombos.map((combo) => {
                const stepCount = combo.recipe?.steps.length ?? 0;
                return (
                  <li key={combo.id}>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetDish(combo)}
                      className="flex min-h-[52px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F4F2EC] active:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-medium leading-snug text-[#1B1E1C]">
                          {combo.name}
                        </p>
                        {combo.tag && (
                          <span className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#575A55]">
                            {combo.tag === 'Parrilla' && (
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[#D97706]"
                                aria-hidden="true"
                              />
                            )}
                            {combo.tag}
                          </span>
                        )}
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <span className="block text-xs font-semibold text-[#575A55]">
                          {combo.items.length} ing.
                        </span>
                        {stepCount > 0 && (
                          <span className="block text-[11px] font-semibold text-[#1E5631]">
                            {stepCount} pasos
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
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

      {/* Trip Selector / Manager Sheet (⋯) */}
      <BottomSheet
        open={tripDrawerOpen}
        title="Viajes"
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
                className={`flex min-h-[54px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
                  isActive
                    ? 'border-[#1E5631]/30 bg-[#1E5631]/8'
                    : 'border-black/[0.06] bg-white active:bg-[#F4F2EC]'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1B1E1C]">
                    {trip.name}
                  </p>
                  <p className="text-xs text-[#575A55] tabular-nums">
                    {formatDateRange(trip.startDate, trip.endDate)} ·{' '}
                    {trip.days.length} días
                  </p>
                </div>
                {isActive && (
                  <span className="shrink-0 rounded-full bg-[#1E5631] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Activo
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!shoppingMode && (
          <div className="mt-5 grid grid-cols-1 gap-2 border-t border-black/[0.06] pt-4">
            <button
              type="button"
              onClick={openEditTripSheet}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F4F2EC] px-4 text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            >
              <Pencil className="h-4 w-4 text-[#1E5631]" aria-hidden="true" />
              Editar viaje actual
            </button>

            <button
              type="button"
              onClick={() => {
                setTripDrawerOpen(false);
                setNewTripOpen(true);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1E5631] px-4 text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nuevo viaje
            </button>

            <button
              type="button"
              onClick={() => {
                onDuplicateTrip(activeTrip);
                setTripDrawerOpen(false);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F4F2EC] px-4 text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            >
              <Copy className="h-4 w-4 text-[#575A55]" aria-hidden="true" />
              Duplicar viaje (sin tachados)
            </button>

            <button
              type="button"
              disabled={trips.length <= 1}
              onClick={() => {
                setTripDrawerOpen(false);
                setDeleteConfirmOpen(true);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-semibold text-red-700 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {trips.length <= 1
                ? 'Crea otro viaje para poder eliminar este'
                : `Eliminar "${activeTrip.name}"`}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Edit Existing Trip Sheet */}
      <BottomSheet
        open={editTripOpen}
        title="Editar viaje"
        subtitle="Mantiene tus comidas existentes al mover o sumar días"
        onClose={() => setEditTripOpen(false)}
        footer={
          <button
            type="submit"
            form="edit-trip-form"
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1E5631] text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            Guardar cambios
          </button>
        }
      >
        <form id="edit-trip-form" onSubmit={handleSaveEditTrip} className="space-y-4">
          <div>
            <label
              htmlFor="edit-trip-name-input"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Nombre del viaje
            </label>
            <input
              id="edit-trip-name-input"
              type="text"
              required
              value={editTripName}
              onChange={(e) => setEditTripName(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-trip-start-input"
                className="block text-sm font-semibold text-[#1B1E1C]"
              >
                Inicio
              </label>
              <input
                id="edit-trip-start-input"
                type="date"
                required
                value={editTripStart}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setEditTripStart(nextStart);
                  if (nextStart > editTripEnd) setEditTripEnd(nextStart);
                }}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-2.5 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
            <div>
              <label
                htmlFor="edit-trip-end-input"
                className="block text-sm font-semibold text-[#1B1E1C]"
              >
                Fin
              </label>
              <input
                id="edit-trip-end-input"
                type="date"
                required
                min={editTripStart}
                value={editTripEnd}
                onChange={(e) => setEditTripEnd(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-2.5 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#1B1E1C]">
              Comensales por defecto
            </span>
            <div className="mt-1.5 inline-flex items-center rounded-xl border border-black/[0.08] bg-[#F4F2EC]">
              <button
                type="button"
                onClick={() => setEditTripDiners((d) => Math.max(1, d - 1))}
                aria-label="Restar comensal"
                className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-l-xl text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[44px] text-center text-base font-bold text-[#1B1E1C] tabular-nums">
                {editTripDiners}
              </span>
              <button
                type="button"
                onClick={() => setEditTripDiners((d) => Math.min(30, d + 1))}
                aria-label="Sumar comensal"
                className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-r-xl text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* New Trip Sheet */}
      <BottomSheet
        open={newTripOpen}
        title="Nuevo viaje"
        onClose={() => setNewTripOpen(false)}
        footer={
          <button
            type="submit"
            form="new-trip-form"
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1E5631] text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            Crear viaje
          </button>
        }
      >
        <form id="new-trip-form" onSubmit={handleCreateNewTrip} className="space-y-4">
          <div>
            <label
              htmlFor="trip-name-input"
              className="block text-sm font-semibold text-[#1B1E1C]"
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
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="trip-start-input"
                className="block text-sm font-semibold text-[#1B1E1C]"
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
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-2.5 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
            <div>
              <label
                htmlFor="trip-end-input"
                className="block text-sm font-semibold text-[#1B1E1C]"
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
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-2.5 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#1B1E1C]">
              Comensales por defecto
            </span>
            <div className="mt-1.5 inline-flex items-center rounded-xl border border-black/[0.08] bg-[#F4F2EC]">
              <button
                type="button"
                onClick={() => setNewDiners((d) => Math.max(1, d - 1))}
                aria-label="Restar comensal"
                className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-l-xl text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[44px] text-center text-base font-bold text-[#1B1E1C] tabular-nums">
                {newDiners}
              </span>
              <button
                type="button"
                onClick={() => setNewDiners((d) => Math.min(30, d + 1))}
                aria-label="Sumar comensal"
                className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-r-xl text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* Save As Frequent Dish Sheet */}
      <BottomSheet
        open={saveComboTarget !== null}
        title="Guardar como plato frecuente"
        onClose={() => setSaveComboTarget(null)}
        footer={
          saveComboTarget ? (
            <button
              type="submit"
              form="save-combo-form"
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1E5631] text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              Guardar plato
            </button>
          ) : undefined
        }
      >
        {saveComboTarget && (
          <form
            id="save-combo-form"
            onSubmit={handleCreateComboSubmit}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="combo-name-input"
                className="block text-sm font-semibold text-[#1B1E1C]"
              >
                Nombre del plato
              </label>
              <input
                id="combo-name-input"
                type="text"
                required
                placeholder={saveComboTarget.suggestedName}
                value={comboNameInput}
                onChange={(e) => setComboNameInput(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
            <p className="text-xs text-[#575A55]">
              Guardará {saveComboTarget.items.length} ingredientes (base {saveComboTarget.baseDiners}p)
              {saveComboTarget.recipe?.steps.length
                ? ` y su receta (${saveComboTarget.recipe.steps.length} pasos)`
                : ''}{' '}
              en Base → Recetario para repetirlo en 1 toque.
            </p>
          </form>
        )}
      </BottomSheet>

      {/* Recipe Sheet (Modo Cocina) */}
      <RecipeSheet
        open={recipeTarget !== null && activeRecipeMeal !== null}
        mealKey={
          recipeTarget
            ? `${activeTrip.id}-${recipeTarget.dayDate}-${recipeTarget.mealType}`
            : ''
        }
        title={
          activeRecipeParsedTag.description ||
          activeRecipeParsedTag.badge ||
          (recipeTarget?.mealType === 'almuerzo' ? 'Almuerzo' : 'Cena')
        }
        subtitle={
          recipeTarget
            ? `${recipeTarget.mealType === 'almuerzo' ? 'Almuerzo' : 'Cena'} · ${formatDayHeading(recipeTarget.dayDate)}`
            : undefined
        }
        ingredients={activeRecipeMeal?.ingredients ?? []}
        recipe={activeRecipeMeal?.recipe}
        readOnly={shoppingMode}
        onSaveRecipe={(nextRecipe) => {
          if (!recipeTarget) return;
          handleSaveMealRecipe(
            recipeTarget.dayDate,
            recipeTarget.mealType,
            nextRecipe
          );
        }}
        onClose={() => setRecipeTarget(null)}
      />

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
