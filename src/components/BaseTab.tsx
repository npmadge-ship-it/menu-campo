import { useMemo, useState } from 'react';
import { BookOpen, Check, Lock, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  QUICK_MEAL_TAGS,
  UNITS,
  type CatalogItem,
  type Category,
  type Combo,
  type ComboItem,
  type HouseBasic,
  type IngredientEntry,
  type MealRecipe,
  type QuickMealTag,
  type Unit,
} from '../types';
import { cloneRecipe } from '../data/seedData';
import { fuzzySearchItems } from '../utils/fuzzySearch';
import { formatEntryQuantity } from '../utils/shoppingAggregator';
import { createId } from '../utils/textUtils';
import { BottomSheet } from './BottomSheet';
import { IngredientPickerModal } from './IngredientPickerModal';
import { RecipeSheet } from './RecipeSheet';

type BaseSubTab = 'basicos' | 'catalogo' | 'combos';

interface BaseTabProps {
  basics: HouseBasic[];
  catalog: CatalogItem[];
  combos: Combo[];
  shoppingMode: boolean;
  onToggleBasic: (basicId: string) => void;
  onSaveBasic: (basic: HouseBasic) => void;
  onDeleteBasic: (basic: HouseBasic) => void;
  onSaveCatalogItem: (item: CatalogItem) => void;
  onSaveCatalogItems: (items: CatalogItem[]) => void;
  onDeleteCatalogItem: (item: CatalogItem) => void;
  onSaveCombo: (combo: Combo) => void;
  onDeleteCombo: (combo: Combo) => void;
  onGoToCompras: () => void;
}

export function BaseTab({
  basics,
  catalog,
  combos,
  shoppingMode,
  onToggleBasic,
  onSaveBasic,
  onDeleteBasic,
  onSaveCatalogItem,
  onSaveCatalogItems,
  onDeleteCatalogItem,
  onSaveCombo,
  onDeleteCombo,
  onGoToCompras,
}: BaseTabProps) {
  const [subTab, setSubTab] = useState<BaseSubTab>('basicos');

  const [basicQuery, setBasicQuery] = useState('');
  const [basicModalOpen, setBasicModalOpen] = useState(false);
  const [editingBasic, setEditingBasic] = useState<HouseBasic | null>(null);
  const [basicName, setBasicName] = useState('');
  const [basicNote, setBasicNote] = useState('');

  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<'Todas' | Category>('Todas');
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState<CatalogItem | null>(null);
  const [catName, setCatName] = useState('');
  const [catCategory, setCatCategory] = useState<Category>('Verduras y frutas');
  const [catUnit, setCatUnit] = useState<Unit>('und');

  const [comboQuery, setComboQuery] = useState('');
  const [comboModalOpen, setComboModalOpen] = useState(false);
  const [editingComboId, setEditingComboId] = useState<string | null>(null);
  const [comboName, setComboName] = useState('');
  const [comboTag, setComboTag] = useState<QuickMealTag | undefined>(undefined);
  const [comboBaseDiners, setComboBaseDiners] = useState<number>(2);
  const [comboItems, setComboItems] = useState<ComboItem[]>([]);
  const [comboRecipeStepsText, setComboRecipeStepsText] = useState('');
  const [comboRecipeNote, setComboRecipeNote] = useState('');
  const [comboRecipeTips, setComboRecipeTips] = useState<MealRecipe['tips']>(undefined);
  const [comboItemPickerOpen, setComboItemPickerOpen] = useState(false);
  const [editingComboItemIndex, setEditingComboItemIndex] = useState<number | null>(null);
  const [viewingRecipeComboId, setViewingRecipeComboId] = useState<string | null>(null);

  const filteredBasics = useMemo(() => {
    return basicQuery.trim()
      ? fuzzySearchItems(basics, basicQuery, (b) => b.name, basics.length).map(
          (r) => r.item
        )
      : [...basics].sort((a, b) => {
          if (a.needed !== b.needed) return a.needed ? -1 : 1;
          return a.name.localeCompare(b.name, 'es-PE');
        });
  }, [basics, basicQuery]);

  const neededBasicsCount = useMemo(
    () => basics.filter((b) => b.needed).length,
    [basics]
  );

  const filteredCatalog = useMemo(() => {
    const byCategory =
      catalogCategory === 'Todas'
        ? catalog
        : catalog.filter((item) => item.category === catalogCategory);

    if (!catalogQuery.trim()) {
      return [...byCategory].sort((a, b) =>
        a.name.localeCompare(b.name, 'es-PE')
      );
    }

    return fuzzySearchItems(
      byCategory,
      catalogQuery,
      (item) => item.name,
      byCategory.length
    ).map((r) => r.item);
  }, [catalog, catalogQuery, catalogCategory]);

  const filteredCombos = useMemo(() => {
    if (!comboQuery.trim()) return combos;
    return fuzzySearchItems(
      combos,
      comboQuery,
      (c) =>
        `${c.name} ${c.tag ?? ''} ${c.items.map((i) => i.name).join(' ')} ${(
          c.recipe?.steps ?? []
        ).join(' ')}`,
      combos.length
    ).map((r) => r.item);
  }, [combos, comboQuery]);

  const viewingRecipeCombo = useMemo(
    () => combos.find((c) => c.id === viewingRecipeComboId) ?? null,
    [combos, viewingRecipeComboId]
  );

  const openNewBasic = () => {
    setEditingBasic(null);
    setBasicName('');
    setBasicNote('');
    setBasicModalOpen(true);
  };

  const openEditBasic = (basic: HouseBasic) => {
    setEditingBasic(basic);
    setBasicName(basic.name);
    setBasicNote(basic.note ?? '');
    setBasicModalOpen(true);
  };

  const handleSubmitBasic = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = basicName.trim();
    if (!clean) return;
    onSaveBasic({
      id: editingBasic?.id ?? createId('bas'),
      name: clean,
      needed: editingBasic?.needed ?? false,
      defaultQuantity: editingBasic?.defaultQuantity,
      defaultUnit: editingBasic?.defaultUnit,
      note: basicNote.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setBasicModalOpen(false);
  };

  const openNewCatalog = () => {
    setEditingCatalog(null);
    setCatName('');
    setCatCategory(
      catalogCategory === 'Todas' ? 'Verduras y frutas' : catalogCategory
    );
    setCatUnit('und');
    setCatalogModalOpen(true);
  };

  const openEditCatalog = (item: CatalogItem) => {
    setEditingCatalog(item);
    setCatName(item.name);
    setCatCategory(item.category);
    setCatUnit(item.defaultUnit);
    setCatalogModalOpen(true);
  };

  const handleSubmitCatalog = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = catName.trim();
    if (!clean) return;
    onSaveCatalogItem({
      id: editingCatalog?.id ?? createId('cat'),
      name: clean,
      category: catCategory,
      defaultUnit: catUnit,
      ...(editingCatalog?.defaultEstimate
        ? { defaultEstimate: editingCatalog.defaultEstimate }
        : {}),
    });
    setCatalogModalOpen(false);
  };

  const openNewCombo = () => {
    setEditingComboId(null);
    setComboName('');
    setComboTag(undefined);
    setComboBaseDiners(2);
    setComboItems([]);
    setComboRecipeStepsText('');
    setComboRecipeNote('');
    setComboRecipeTips(undefined);
    setComboModalOpen(true);
  };

  const openEditCombo = (combo: Combo) => {
    setEditingComboId(combo.id);
    setComboName(combo.name);
    setComboTag(combo.tag);
    setComboBaseDiners(combo.baseDiners ?? 2);
    setComboItems(combo.items.map((i) => ({ ...i })));
    setComboRecipeStepsText(combo.recipe?.steps.join('\n') ?? '');
    setComboRecipeNote(combo.recipe?.generalNote ?? '');
    setComboRecipeTips(
      combo.recipe?.tips
        ? {
            title: combo.recipe.tips.title,
            bullets: [...combo.recipe.tips.bullets],
          }
        : undefined
    );
    setComboModalOpen(true);
  };

  const handleSaveComboIngredient = (
    entry: IngredientEntry,
    newCatalogItem?: CatalogItem
  ) => {
    if (newCatalogItem) {
      onSaveCatalogItem(newCatalogItem);
    }
    const nextItem: ComboItem = {
      ingredientId: entry.ingredientId,
      name: entry.name,
      category: entry.category,
      quantity: entry.quantity,
      unit: entry.unit,
      note: entry.note,
    };
    if (editingComboItemIndex !== null) {
      setComboItems((prev) =>
        prev.map((item, idx) => (idx === editingComboItemIndex ? nextItem : item))
      );
      setEditingComboItemIndex(null);
    } else {
      setComboItems((prev) => [...prev, nextItem]);
    }
  };

  const handleAddManyComboIngredients = (
    entries: IngredientEntry[],
    newCatalogItems?: CatalogItem[]
  ) => {
    if (newCatalogItems && newCatalogItems.length > 0) {
      onSaveCatalogItems(newCatalogItems);
    }
    setComboItems((prev) => [
      ...prev,
      ...entries.map((entry) => ({
        ingredientId: entry.ingredientId,
        name: entry.name,
        category: entry.category,
        quantity: entry.quantity,
        unit: entry.unit,
        note: entry.note,
      })),
    ]);
  };

  const handleSubmitCombo = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = comboName.trim();
    if (!clean || comboItems.length === 0) return;

    const cleanedSteps = comboRecipeStepsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const cleanedNote = comboRecipeNote.trim();
    const nextRecipe: MealRecipe | undefined =
      cleanedSteps.length > 0 || cleanedNote || comboRecipeTips
        ? {
            steps: cleanedSteps,
            ...(cleanedNote ? { generalNote: cleanedNote } : {}),
            ...(comboRecipeTips ? { tips: comboRecipeTips } : {}),
          }
        : undefined;

    onSaveCombo({
      id: editingComboId ?? createId('combo'),
      name: clean,
      tag: comboTag,
      baseDiners: comboBaseDiners,
      items: comboItems,
      ...(nextRecipe ? { recipe: cloneRecipe(nextRecipe) } : {}),
    });
    setComboModalOpen(false);
  };

  const handleSaveComboRecipeDirect = (
    combo: Combo,
    nextRecipe: MealRecipe | undefined
  ) => {
    onSaveCombo({
      ...combo,
      recipe: cloneRecipe(nextRecipe),
    });
  };

  const editingComboEntry: IngredientEntry | null =
    editingComboItemIndex !== null && comboItems[editingComboItemIndex]
      ? {
          id: `combo-item-${editingComboItemIndex}`,
          ingredientId: comboItems[editingComboItemIndex].ingredientId,
          name: comboItems[editingComboItemIndex].name,
          category: comboItems[editingComboItemIndex].category,
          quantity: comboItems[editingComboItemIndex].quantity,
          unit: comboItems[editingComboItemIndex].unit,
          assignee: 'Sin asignar',
          note: comboItems[editingComboItemIndex].note,
        }
      : null;

  return (
    <div className="space-y-4">
      {shoppingMode && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-4 py-3 text-sm text-[#1B1E1C]">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
            <span>Base protegida en Modo Súper.</span>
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

      {/* Segmented Control */}
      <div
        role="tablist"
        aria-label="Secciones de Base"
        className="grid grid-cols-3 gap-1 rounded-2xl bg-black/[0.06] p-1"
      >
        {(
          [
            { id: 'basicos', label: `Básicos (${neededBasicsCount})` },
            { id: 'catalogo', label: `Catálogo (${catalog.length})` },
            { id: 'combos', label: `Recetario (${combos.length})` },
          ] as { id: BaseSubTab; label: string }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`base-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`base-panel-${tab.id}`}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] rounded-xl px-2 text-xs font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
                active
                  ? 'bg-white text-[#1E5631] shadow-2xs'
                  : 'text-[#575A55] hover:text-[#1B1E1C]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: BÁSICOS DE LA CASA */}
      {subTab === 'basicos' && (
        <div
          id="base-panel-basicos"
          role="tabpanel"
          aria-labelledby="base-tab-basicos"
          className="space-y-3"
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#575A55]"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Buscar básico de casa..."
                value={basicQuery}
                onChange={(e) => setBasicQuery(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-black/[0.06] bg-white pl-10 pr-3 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
            {!shoppingMode && (
              <button
                type="button"
                onClick={openNewBasic}
                aria-label="Nuevo básico de la casa"
                className="inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-full bg-[#1E5631] text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <ul className="overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)]">
            {filteredBasics.map((basic, idx) => (
              <li
                key={basic.id}
                className={`flex min-h-[54px] items-center justify-between gap-2 py-1.5 pl-4 pr-1.5 ${
                  idx > 0 ? 'border-t border-black/[0.06]' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-[#1B1E1C]">
                    {basic.name}
                  </p>
                  <p
                    className={`text-xs font-medium ${
                      basic.needed ? 'text-[#1E5631]' : 'text-[#575A55]'
                    }`}
                  >
                    {basic.needed ? 'Falta → Comprar' : 'OK / En casa'}
                    {basic.note ? ` · ${basic.note}` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={basic.needed}
                    aria-label={`${basic.name}: ${basic.needed ? 'Falta comprar' : 'OK en casa'}`}
                    disabled={shoppingMode}
                    onClick={() => onToggleBasic(basic.id)}
                    className="inline-flex min-h-[44px] min-w-[50px] items-center justify-center rounded-xl disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                  >
                    <span
                      className={`flex h-[26px] w-[44px] items-center rounded-full p-0.5 transition-colors ${
                        basic.needed ? 'bg-[#1E5631]' : 'bg-black/15'
                      }`}
                    >
                      <span
                        className={`h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
                          basic.needed ? 'translate-x-[18px]' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>

                  {!shoppingMode && (
                    <button
                      type="button"
                      onClick={() => openEditBasic(basic)}
                      aria-label={`Editar ${basic.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#575A55] hover:bg-black/[0.04] hover:text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* SUB-TAB 2: CATÁLOGO PERUANO */}
      {subTab === 'catalogo' && (
        <div
          id="base-panel-catalogo"
          role="tabpanel"
          aria-labelledby="base-tab-catalogo"
          className="space-y-3"
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#575A55]"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Buscar ingrediente..."
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-black/[0.06] bg-white pl-10 pr-3 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
            {!shoppingMode && (
              <button
                type="button"
                onClick={openNewCatalog}
                aria-label="Crear ingrediente en catálogo"
                className="inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-full bg-[#1E5631] text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            aria-label="Filtrar catálogo por categoría"
            value={catalogCategory}
            onChange={(e) =>
              setCatalogCategory(e.target.value as 'Todas' | Category)
            }
            className="min-h-[46px] w-full rounded-xl border border-black/[0.06] bg-white px-3.5 text-base font-medium text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
          >
            <option value="Todas">Todas las categorías ({catalog.length})</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <ul className="overflow-hidden rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)]">
            {filteredCatalog.map((item, idx) => (
              <li
                key={item.id}
                className={`flex min-h-[52px] items-center justify-between gap-2 pl-4 pr-1 ${
                  idx > 0 ? 'border-t border-black/[0.06]' : ''
                }`}
              >
                <div className="min-w-0 flex-1 py-2">
                  <p className="truncate text-[15px] font-medium text-[#1B1E1C]">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#575A55]">
                    {item.category} · unidad base: <strong>{item.defaultUnit}</strong>
                  </p>
                </div>

                {!shoppingMode && (
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => openEditCatalog(item)}
                      aria-label={`Editar ${item.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#575A55] hover:bg-black/[0.04] hover:text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCatalogItem(item)}
                      aria-label={`Eliminar ${item.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#575A55] hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </li>
            ))}
            {filteredCatalog.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-[#575A55]">
                No hay ingredientes que coincidan con la búsqueda.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* SUB-TAB 3: RECETARIO Y PLATOS FRECUENTES */}
      {subTab === 'combos' && (
        <div
          id="base-panel-combos"
          role="tabpanel"
          aria-labelledby="base-tab-combos"
          className="space-y-3"
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#575A55]"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Buscar plato, ingrediente o paso..."
                aria-label="Buscar en el recetario"
                value={comboQuery}
                onChange={(e) => setComboQuery(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-black/[0.06] bg-white pl-10 pr-3 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
            {!shoppingMode && (
              <button
                type="button"
                onClick={openNewCombo}
                aria-label="Nuevo plato y receta"
                className="inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-full bg-[#1E5631] text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="space-y-3">
            {filteredCombos.map((combo) => {
              const stepCount = combo.recipe?.steps.length ?? 0;
              return (
                <div
                  key={combo.id}
                  className="rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-4 pt-4 pb-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] font-semibold text-[#1B1E1C]">
                          {combo.name}
                        </h3>
                        {combo.tag && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#575A55]">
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
                      <p className="mt-0.5 text-xs text-[#575A55] tabular-nums">
                        {combo.items.length} ingredientes · base {combo.baseDiners ?? 2}p
                        {stepCount > 0 ? ` · ${stepCount} pasos` : ''}
                      </p>
                    </div>

                    {!shoppingMode && (
                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => openEditCombo(combo)}
                          aria-label={`Editar plato ${combo.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#575A55] hover:bg-black/[0.04] hover:text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCombo(combo)}
                          aria-label={`Eliminar plato ${combo.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#575A55] hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#575A55] tabular-nums">
                    {combo.items
                      .map((item) => {
                        const qty = formatEntryQuantity(item.quantity, item.unit);
                        return qty ? `${item.name} (${qty})` : item.name;
                      })
                      .join(' · ')}
                  </p>

                  {(stepCount > 0 || !shoppingMode) && (
                    <div className="mt-2 border-t border-black/[0.06] pt-1">
                      <button
                        type="button"
                        onClick={() => setViewingRecipeComboId(combo.id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1E5631] tabular-nums active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                      >
                        <BookOpen className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {stepCount > 0
                            ? `Ver receta (${stepCount} pasos)`
                            : 'Agregar receta'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredCombos.length === 0 && (
              <div className="rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-4 py-6 text-center text-sm text-[#575A55]">
                No hay platos que coincidan con la búsqueda.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Basic Create/Edit Sheet */}
      <BottomSheet
        open={basicModalOpen}
        title={editingBasic ? 'Editar básico' : 'Nuevo básico de casa'}
        onClose={() => setBasicModalOpen(false)}
        footer={
          <div className="flex flex-col gap-2">
            <button
              type="submit"
              form="basic-edit-form"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E5631] text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Guardar
            </button>
            {editingBasic && (
              <button
                type="button"
                onClick={() => {
                  onDeleteBasic(editingBasic);
                  setBasicModalOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-red-50 text-sm font-semibold text-red-700 active:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Eliminar básico
              </button>
            )}
          </div>
        }
      >
        <form id="basic-edit-form" onSubmit={handleSubmitBasic} className="space-y-4">
          <div>
            <label
              htmlFor="basic-name-input"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Nombre
            </label>
            <input
              id="basic-name-input"
              type="text"
              required
              value={basicName}
              onChange={(e) => setBasicName(e.target.value)}
              placeholder="Ej. Papel aluminio, Carbón..."
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>

          <div>
            <label
              htmlFor="basic-note-input"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Nota corta <span className="font-normal text-[#575A55]">(opc.)</span>
            </label>
            <input
              id="basic-note-input"
              type="text"
              value={basicNote}
              onChange={(e) => setBasicNote(e.target.value)}
              placeholder="Ej. bolsa de 5 kg"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>
        </form>
      </BottomSheet>

      {/* Catalog Create/Edit Sheet */}
      <BottomSheet
        open={catalogModalOpen}
        title={editingCatalog ? 'Editar ingrediente' : 'Nuevo ingrediente'}
        onClose={() => setCatalogModalOpen(false)}
        footer={
          <button
            type="submit"
            form="catalog-edit-form"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E5631] text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Guardar ingrediente
          </button>
        }
      >
        <form id="catalog-edit-form" onSubmit={handleSubmitCatalog} className="space-y-4">
          <div>
            <label
              htmlFor="cat-name-input"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Nombre
            </label>
            <input
              id="cat-name-input"
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Ej. Palta fuerte"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>

          <div>
            <label
              htmlFor="cat-category-select"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Pasillo de supermercado
            </label>
            <select
              id="cat-category-select"
              value={catCategory}
              onChange={(e) => setCatCategory(e.target.value as Category)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="cat-unit-select"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Unidad por defecto
            </label>
            <select
              id="cat-unit-select"
              value={catUnit}
              onChange={(e) => setCatUnit(e.target.value as Unit)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3 text-base text-[#1B1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </form>
      </BottomSheet>

      {/* Frequent Dish (Combo) Create/Edit Sheet — tapping any ingredient edits its qty/unit/note */}
      <BottomSheet
        open={comboModalOpen}
        title={editingComboId ? 'Editar plato frecuente' : 'Nuevo plato frecuente'}
        onClose={() => setComboModalOpen(false)}
        footer={
          <button
            type="submit"
            form="combo-edit-form"
            disabled={!comboName.trim() || comboItems.length === 0}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E5631] text-sm font-semibold text-white active:bg-[#164225] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Guardar plato
          </button>
        }
      >
        <form id="combo-edit-form" onSubmit={handleSubmitCombo} className="space-y-4">
          <div>
            <label
              htmlFor="edit-combo-name"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Nombre del plato
            </label>
            <input
              id="edit-combo-name"
              type="text"
              required
              value={comboName}
              onChange={(e) => setComboName(e.target.value)}
              placeholder="Ej. Parrilla clásica"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-[#575A55]">
              Etiqueta opcional
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {QUICK_MEAL_TAGS.map((tagOpt) => {
                const active = comboTag === tagOpt;
                return (
                  <button
                    key={tagOpt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setComboTag(active ? undefined : tagOpt)}
                    className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
                      active
                        ? 'border-[#1E5631] bg-[#1E5631] text-white'
                        : 'border-black/[0.08] bg-white text-[#1B1E1C]'
                    }`}
                  >
                    {tagOpt}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1B1E1C]">
                Ingredientes ({comboItems.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingComboItemIndex(null);
                  setComboItemPickerOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[#1E5631] hover:bg-[#1E5631]/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Agregar
              </button>
            </div>

            {comboItems.length > 0 ? (
              <ul className="mt-1.5 overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
                {comboItems.map((item, idx) => {
                  const qty = formatEntryQuantity(item.quantity, item.unit);
                  return (
                    <li
                      key={`${item.name}-${idx}`}
                      className={idx > 0 ? 'border-t border-black/[0.06]' : ''}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setEditingComboItemIndex(idx);
                          setComboItemPickerOpen(true);
                        }}
                        className="flex min-h-[46px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left hover:bg-[#F4F2EC] active:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-[#1B1E1C]">
                            {item.name}
                          </span>
                          {item.note && (
                            <span className="block truncate text-xs text-[#575A55]">
                              {item.note}
                            </span>
                          )}
                        </div>
                        {qty && (
                          <span className="shrink-0 text-xs font-semibold text-[#575A55] tabular-nums">
                            {qty}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[#575A55]">
                Agrega al menos un ingrediente para guardar el plato.
              </p>
            )}
            {comboItems.length > 0 && (
              <p className="mt-1.5 text-[11px] text-[#575A55]">
                Toca cualquier ingrediente para editar su cantidad, unidad o quitarlo.
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-black/[0.06] pt-4">
            <div>
              <label
                htmlFor="edit-combo-recipe-note"
                className="block text-sm font-semibold text-[#1B1E1C]"
              >
                Nota previa de receta <span className="font-normal text-[#575A55]">(opc.)</span>
              </label>
              <input
                id="edit-combo-recipe-note"
                type="text"
                maxLength={160}
                value={comboRecipeNote}
                onChange={(e) => setComboRecipeNote(e.target.value)}
                placeholder="Ej. Descongelar 24 h antes en refri..."
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-combo-recipe-steps"
                className="block text-sm font-semibold text-[#1B1E1C]"
              >
                Receta paso a paso <span className="font-normal text-[#575A55]">(opc.)</span>
              </label>
              <p className="mt-0.5 text-xs text-[#575A55]">
                Escribe un paso por línea. Se copiará automáticamente al repetir este plato en un viaje.
              </p>
              <textarea
                id="edit-combo-recipe-steps"
                rows={5}
                value={comboRecipeStepsText}
                onChange={(e) => setComboRecipeStepsText(e.target.value)}
                placeholder="Corta las papas en cubos...&#10;Sella el pollo 4–5 min por lado..."
                className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-base leading-relaxed text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
              />
            </div>
          </div>
        </form>
      </BottomSheet>

      <IngredientPickerModal
        open={comboItemPickerOpen}
        title={
          editingComboEntry
            ? 'Editar ingrediente del plato'
            : 'Agregar ingrediente al plato'
        }
        catalog={catalog}
        initialEntry={editingComboEntry}
        hideAssignee
        onSave={handleSaveComboIngredient}
        onSaveMany={handleAddManyComboIngredients}
        onDelete={
          editingComboItemIndex !== null
            ? () => {
                const idxToRemove = editingComboItemIndex;
                setComboItems((prev) => prev.filter((_, i) => i !== idxToRemove));
                setEditingComboItemIndex(null);
              }
            : undefined
        }
        onClose={() => {
          setComboItemPickerOpen(false);
          setEditingComboItemIndex(null);
        }}
      />

      <RecipeSheet
        open={viewingRecipeCombo !== null}
        mealKey={viewingRecipeCombo ? `combo-${viewingRecipeCombo.id}` : ''}
        title={viewingRecipeCombo?.name ?? ''}
        subtitle={
          viewingRecipeCombo
            ? `Recetario · base ${viewingRecipeCombo.baseDiners ?? 2} personas`
            : undefined
        }
        ingredients={
          viewingRecipeCombo
            ? viewingRecipeCombo.items.map((item, idx) => ({
                id: `combo-view-ing-${idx}`,
                ingredientId: item.ingredientId,
                name: item.name,
                category: item.category,
                quantity: item.quantity,
                unit: item.unit,
                assignee: 'Sin asignar',
                note: item.note,
              }))
            : []
        }
        recipe={viewingRecipeCombo?.recipe}
        readOnly={shoppingMode}
        onSaveRecipe={(nextRecipe) => {
          if (!viewingRecipeCombo) return;
          handleSaveComboRecipeDirect(viewingRecipeCombo, nextRecipe);
        }}
        onClose={() => setViewingRecipeComboId(null)}
      />
    </div>
  );
}
