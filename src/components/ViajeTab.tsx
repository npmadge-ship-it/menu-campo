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
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Users,
  X,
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
} from '../utils/dateUtils';
import { formatEntryQuantity } from '../utils/shoppingAggregator';
import { createId } from '../utils/textUtils';
import { AnimatedList } from './AnimatedList';
import { BottomSheet } from './BottomSheet';
import { ConfirmModal } from './ConfirmModal';
import { IngredientPickerModal } from './IngredientPickerModal';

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
  const [comboApplyTarget, setComboApplyTarget] = useState<ComboApplyTarget>(null);
  const [saveComboTarget, setSaveComboTarget] = useState<SaveComboTarget>(null);
  const [comboNameInput, setComboNameInput] = useState('');
  const [editingTagMealId, setEditingTagMealId] = useState<string | null>(null);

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

  const handleRemoveMealIngredient = (
    dayDate: string,
    mealType: MealType,
    ing: IngredientEntry
  ) => {
    mutateMeal(
      dayDate,
      mealType,
      (meal) => ({
        ...meal,
        ingredients: meal.ingredients.filter((i) => i.id !== ing.id),
      }),
      `Quitado: ${ing.name}`
    );
  };

  const handleRemoveExtra = (ing: IngredientEntry) => {
    if (shoppingMode) return;
    const updatedTrip: Trip = {
      ...activeTrip,
      extras: activeTrip.extras.filter((i) => i.id !== ing.id),
      updatedAt: new Date().toISOString(),
    };
    onUpdateTrip(updatedTrip, `Quitado de extras: ${ing.name}`, activeTrip);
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

  return (
    <div className="space-y-4">
      {shoppingMode && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-800">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 shrink-0 text-slate-700" />
            <span>Menú en solo lectura mientras compras.</span>
          </div>
          <button
            type="button"
            onClick={onGoToCompras}
            className="min-h-[40px] shrink-0 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white"
          >
            Ir a Compras
          </button>
        </div>
      )}

      {/* Active Trip Header Card */}
      <section className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setTripDrawerOpen(true)}
            className="flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl bg-stone-50 px-3.5 py-2 text-left active:bg-stone-100"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-base font-bold text-stone-900">
                  {activeTrip.name}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDateRange(activeTrip.startDate, activeTrip.endDate)}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {activeTrip.defaultDiners} pers.
                </span>
              </div>
            </div>
            <ChevronDown className="h-5 w-5 shrink-0 text-stone-500" />
          </button>

          {!shoppingMode && (
            <button
              type="button"
              onClick={() => setNewTripOpen(true)}
              aria-label="Crear nuevo viaje"
              className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl bg-[#3F5238] text-white shadow-xs active:bg-[#31412B]"
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </div>
      </section>

      {/* Days Grid */}
      <div className="space-y-4">
        {activeTrip.days.map((day) => (
          <section
            key={day.date}
            className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs"
          >
            <div className="border-b border-stone-200 bg-stone-50 px-4 py-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-stone-700">
                {formatDayHeading(day.date)}
              </h2>
            </div>

            <div className="divide-y divide-stone-200">
              {(['almuerzo', 'cena'] as MealType[]).map((mealType) => {
                const meal = day[mealType];
                const isLunch = mealType === 'almuerzo';
                const label = isLunch ? 'Almuerzo' : 'Cena';

                return (
                  <div key={meal.id} className="p-3.5">
                    {/* Slot Header Row: Icon + Label + Toggle Switch + Diners */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                            meal.enabled
                              ? 'bg-[#EDF2EA] text-[#3F5238]'
                              : 'bg-stone-100 text-stone-400'
                          }`}
                        >
                          {isLunch ? (
                            <Sun className="h-4 w-4" />
                          ) : (
                            <Moon className="h-4 w-4" />
                          )}
                        </span>
                        <span
                          className={`text-base font-bold ${
                            meal.enabled ? 'text-stone-900' : 'text-stone-400'
                          }`}
                        >
                          {label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {meal.enabled && (
                          <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50">
                            <button
                              type="button"
                              disabled={shoppingMode || meal.diners <= 1}
                              onClick={() =>
                                mutateMeal(day.date, mealType, (m) => ({
                                  ...m,
                                  diners: Math.max(1, m.diners - 1),
                                }))
                              }
                              aria-label={`Reducir comensales en ${label}`}
                              className="inline-flex min-h-[44px] min-w-[40px] items-center justify-center text-stone-700 disabled:opacity-35"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span
                              className="min-w-[36px] text-center text-xs font-bold text-stone-800"
                              title="Comensales"
                            >
                              {meal.diners}p
                            </span>
                            <button
                              type="button"
                              disabled={shoppingMode}
                              onClick={() =>
                                mutateMeal(day.date, mealType, (m) => ({
                                  ...m,
                                  diners: Math.min(30, m.diners + 1),
                                }))
                              }
                              aria-label={`Aumentar comensales en ${label}`}
                              className="inline-flex min-h-[44px] min-w-[40px] items-center justify-center text-stone-700 disabled:opacity-35"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        )}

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
                          className="relative inline-flex h-8 w-14 min-h-[44px] items-center rounded-full px-1 transition disabled:opacity-50"
                        >
                          <span
                            className={`flex h-7 w-12 items-center rounded-full p-0.5 transition-colors ${
                              meal.enabled ? 'bg-[#3F5238]' : 'bg-stone-300'
                            }`}
                          >
                            <span
                              className={`h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                                meal.enabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </span>
                        </button>
                      </div>
                    </div>

                    {meal.enabled && (
                      <div className="mt-3 space-y-3">
                        {/* Optional short tag chips + custom input */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {QUICK_MEAL_TAGS.map((quickTag) => {
                            const active =
                              meal.tag === quickTag ||
                              meal.tag.startsWith(`${quickTag} · `);
                            return (
                              <button
                                key={quickTag}
                                type="button"
                                disabled={shoppingMode}
                                onClick={() =>
                                  mutateMeal(day.date, mealType, (m) => ({
                                    ...m,
                                    tag: m.tag === quickTag ? '' : quickTag,
                                  }))
                                }
                                className={`min-h-[36px] rounded-full border px-3 text-xs font-semibold transition disabled:opacity-50 ${
                                  active
                                    ? 'border-[#3F5238] bg-[#3F5238] text-white'
                                    : 'border-stone-200 bg-stone-50 text-stone-700 active:bg-stone-100'
                                }`}
                              >
                                {quickTag}
                              </button>
                            );
                          })}

                          {!shoppingMode && editingTagMealId !== meal.id && (
                            <button
                              type="button"
                              onClick={() => setEditingTagMealId(meal.id)}
                              className="min-h-[36px] rounded-full border border-dashed border-stone-300 px-2.5 text-xs font-medium text-stone-600 active:bg-stone-100"
                            >
                              + Etiqueta
                            </button>
                          )}
                        </div>

                        {meal.tag &&
                          !(QUICK_MEAL_TAGS as readonly string[]).includes(
                            meal.tag
                          ) && (
                            <div className="flex items-start justify-between gap-2 rounded-xl border border-[#C9D8C2] bg-[#EDF2EA] px-3 py-1.5 text-xs font-semibold leading-snug text-[#2F4029]">
                              <span className="min-w-0 flex-1">{meal.tag}</span>
                              {!shoppingMode && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    mutateMeal(day.date, mealType, (m) => ({
                                      ...m,
                                      tag: '',
                                    }))
                                  }
                                  aria-label="Quitar etiqueta"
                                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-black/10"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}

                        {editingTagMealId === meal.id && !shoppingMode && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              maxLength={90}
                              placeholder="Ej. Pollo a la plancha, Ceviche, Pasta..."
                              defaultValue={meal.tag}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                mutateMeal(day.date, mealType, (m) => ({
                                  ...m,
                                  tag: val,
                                }));
                                setEditingTagMealId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const val = e.currentTarget.value.trim();
                                  mutateMeal(day.date, mealType, (m) => ({
                                    ...m,
                                    tag: val,
                                  }));
                                  setEditingTagMealId(null);
                                }
                              }}
                              className="min-h-[44px] flex-1 rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900 focus:border-[#3F5238] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingTagMealId(null)}
                              className="min-h-[44px] rounded-xl bg-stone-100 px-3 text-xs font-semibold text-stone-700"
                            >
                              Listo
                            </button>
                          </div>
                        )}

                        {/* Animated ingredient rows */}
                        {meal.ingredients.length > 0 ? (
                          <AnimatedList className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50/50">
                            {meal.ingredients.map((ing) => {
                              const qty = formatEntryQuantity(ing.quantity, ing.unit);
                              return (
                                <li
                                  key={ing.id}
                                  className="flex min-h-[48px] items-center justify-between gap-2 pl-3 pr-1"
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
                                    className="flex min-h-[48px] min-w-0 flex-1 flex-col justify-center py-1.5 text-left disabled:cursor-default"
                                  >
                                    <div className="flex flex-wrap items-baseline gap-x-1.5">
                                      <span className="text-sm font-semibold text-stone-900">
                                        {ing.name}
                                      </span>
                                      {qty && (
                                        <span className="text-sm font-medium text-[#3F5238]">
                                          · {qty}
                                        </span>
                                      )}
                                      {ing.assignee !== 'Sin asignar' && (
                                        <span className="rounded-md bg-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                                          {ing.assignee === 'Nicolás' ? 'N' : 'C'}
                                        </span>
                                      )}
                                    </div>
                                    {ing.note && (
                                      <span className="text-xs text-stone-500">
                                        {ing.note}
                                      </span>
                                    )}
                                  </button>

                                  {!shoppingMode && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveMealIngredient(
                                          day.date,
                                          mealType,
                                          ing
                                        )
                                      }
                                      aria-label={`Quitar ${ing.name}`}
                                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-700 active:bg-red-100"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </AnimatedList>
                        ) : (
                          <p className="text-xs text-stone-500">
                            Sin ingredientes cargados todavía.
                          </p>
                        )}

                        {/* Action buttons for meal slot */}
                        {!shoppingMode && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPickerTarget({
                                  kind: 'meal',
                                  dayDate: day.date,
                                  mealType,
                                })
                              }
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EDF2EA] px-3.5 text-xs font-bold text-[#2F4029] active:bg-[#dce6d7]"
                            >
                              <Plus className="h-4 w-4" />
                              Ingrediente
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setComboApplyTarget({ dayDate: day.date, mealType })
                              }
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 active:bg-stone-100"
                            >
                              <Layers className="h-4 w-4 text-stone-500" />
                              Usar combo
                            </button>

                            {meal.ingredients.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSaveComboTarget({
                                    items: meal.ingredients,
                                    suggestedName: meal.tag || `${label} favorito`,
                                  });
                                  setComboNameInput(meal.tag || '');
                                }}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 active:bg-stone-100"
                              >
                                <BookmarkPlus className="h-4 w-4 text-stone-500" />
                                Guardar combo
                              </button>
                            )}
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

      {/* Fixed Extras del viaje block */}
      <section className="rounded-2xl border border-[#C9D8C2] bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-bold text-stone-900">
              <Sparkles className="h-4 w-4 text-[#3F5238]" />
              Extras del viaje
            </h2>
            <p className="text-xs text-stone-600">
              Desayunos, bebidas, hielo, piqueos o antojos
            </p>
          </div>
          {!shoppingMode && (
            <button
              type="button"
              onClick={() => setPickerTarget({ kind: 'extra' })}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[#3F5238] px-3.5 text-xs font-bold text-white active:bg-[#31412B]"
            >
              <Plus className="h-4 w-4" />
              Extra
            </button>
          )}
        </div>

        {activeTrip.extras.length > 0 ? (
          <AnimatedList className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50/50">
            {activeTrip.extras.map((extra) => {
              const qty = formatEntryQuantity(extra.quantity, extra.unit);
              return (
                <li
                  key={extra.id}
                  className="flex min-h-[48px] items-center justify-between gap-2 pl-3 pr-1"
                >
                  <button
                    type="button"
                    disabled={shoppingMode}
                    onClick={() =>
                      setPickerTarget({ kind: 'extra', editing: extra })
                    }
                    className="flex min-h-[48px] min-w-0 flex-1 flex-col justify-center py-1.5 text-left disabled:cursor-default"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-1.5">
                      <span className="text-sm font-semibold text-stone-900">
                        {extra.name}
                      </span>
                      {qty && (
                        <span className="text-sm font-medium text-[#3F5238]">
                          · {qty}
                        </span>
                      )}
                      {extra.assignee !== 'Sin asignar' && (
                        <span className="rounded-md bg-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                          {extra.assignee === 'Nicolás' ? 'N' : 'C'}
                        </span>
                      )}
                    </div>
                    {extra.note && (
                      <span className="text-xs text-stone-500">{extra.note}</span>
                    )}
                  </button>

                  {!shoppingMode && (
                    <button
                      type="button"
                      onClick={() => handleRemoveExtra(extra)}
                      aria-label={`Quitar ${extra.name} de extras`}
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </AnimatedList>
        ) : (
          <p className="mt-3 text-xs text-stone-500">
            Agrega aquí desayunos, agua, hielo, vino o piqueos.
          </p>
        )}
      </section>

      {/* Ingredient Picker Modal (1-box + multiline WhatsApp paste) */}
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
                  setTripDrawerOpen(false);
                }}
                className={`flex min-h-[56px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left ${
                  isActive
                    ? 'border-[#3F5238] bg-[#EDF2EA]'
                    : 'border-stone-200 bg-white active:bg-stone-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-stone-900">
                    {trip.name}
                  </p>
                  <p className="text-xs text-stone-600">
                    {formatDateRange(trip.startDate, trip.endDate)} ·{' '}
                    {trip.days.length} días
                  </p>
                </div>
                {isActive && (
                  <span className="shrink-0 rounded-full bg-[#3F5238] px-2.5 py-1 text-[11px] font-bold text-white">
                    Activo
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!shoppingMode && (
          <div className="mt-5 grid grid-cols-1 gap-2 border-t border-stone-200 pt-4">
            <button
              type="button"
              onClick={() => {
                setTripDrawerOpen(false);
                setNewTripOpen(true);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#3F5238] px-4 text-sm font-semibold text-white"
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
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 active:bg-stone-100"
            >
              <Copy className="h-4 w-4" />
              Duplicar &ldquo;{activeTrip.name}&rdquo; (sin tachados)
            </button>

            <button
              type="button"
              disabled={trips.length <= 1}
              onClick={() => {
                setTripDrawerOpen(false);
                setDeleteConfirmOpen(true);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-800 disabled:opacity-40"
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
              className="block text-sm font-semibold text-stone-800"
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
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 focus:border-[#3F5238] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="trip-start-input"
                className="block text-sm font-semibold text-stone-800"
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
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-base text-stone-900"
              />
            </div>
            <div>
              <label
                htmlFor="trip-end-input"
                className="block text-sm font-semibold text-stone-800"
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
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-base text-stone-900"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-stone-800">
              Comensales por defecto
            </span>
            <div className="mt-1.5 inline-flex items-center rounded-xl border border-stone-300 bg-stone-50">
              <button
                type="button"
                onClick={() => setNewDiners((d) => Math.max(1, d - 1))}
                aria-label="Restar comensal"
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center text-stone-700"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[48px] text-center text-base font-bold text-stone-900">
                {newDiners}
              </span>
              <button
                type="button"
                onClick={() => setNewDiners((d) => Math.min(30, d + 1))}
                aria-label="Sumar comensal"
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center text-stone-700"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#3F5238] text-base font-semibold text-white active:bg-[#31412B]"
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
          <p className="text-sm text-stone-600">
            Aún no tienes combos guardados. Puedes crear uno desde cualquier comida o en la pestaña Base.
          </p>
        ) : (
          <div className="space-y-2.5">
            {combos.map((combo) => (
              <button
                key={combo.id}
                type="button"
                onClick={() => handleApplyCombo(combo)}
                className="w-full rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-left active:bg-[#EDF2EA]"
              >
                <p className="text-sm font-bold text-stone-900">{combo.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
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
                className="block text-sm font-semibold text-stone-800"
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
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
              />
            </div>
            <p className="text-xs text-stone-600">
              Guardará {saveComboTarget.items.length} ingredientes para insertarlos en 1 toque.
            </p>
            <button
              type="submit"
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#3F5238] text-base font-semibold text-white"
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
