import { useMemo, useState } from 'react';
import { Check, Lock, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CATEGORIES,
  UNITS,
  type CatalogItem,
  type Category,
  type Combo,
  type ComboItem,
  type HouseBasic,
  type IngredientEntry,
  type Unit,
} from '../types';
import { fuzzySearchItems } from '../utils/fuzzySearch';
import { formatEntryQuantity } from '../utils/shoppingAggregator';
import { createId } from '../utils/textUtils';
import { BottomSheet } from './BottomSheet';
import { IngredientPickerModal } from './IngredientPickerModal';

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

  // Basics state
  const [basicQuery, setBasicQuery] = useState('');
  const [basicModalOpen, setBasicModalOpen] = useState(false);
  const [editingBasic, setEditingBasic] = useState<HouseBasic | null>(null);
  const [basicName, setBasicName] = useState('');
  const [basicNote, setBasicNote] = useState('');

  // Catalog state
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<'Todas' | Category>('Todas');
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState<CatalogItem | null>(null);
  const [catName, setCatName] = useState('');
  const [catCategory, setCatCategory] = useState<Category>('Verduras y frutas');
  const [catUnit, setCatUnit] = useState<Unit>('und');

  // Combos state
  const [comboModalOpen, setComboModalOpen] = useState(false);
  const [editingComboId, setEditingComboId] = useState<string | null>(null);
  const [comboName, setComboName] = useState('');
  const [comboItems, setComboItems] = useState<ComboItem[]>([]);
  const [comboItemPickerOpen, setComboItemPickerOpen] = useState(false);

  // Fuzzy search over Basics (fuse.js + NFD accent tolerance)
  const filteredBasics = useMemo(() => {
    const baseList = basicQuery.trim()
      ? fuzzySearchItems(basics, basicQuery, (b) => b.name, basics.length).map(
          (r) => r.item
        )
      : [...basics].sort((a, b) => {
          if (a.needed !== b.needed) return a.needed ? -1 : 1;
          return a.name.localeCompare(b.name, 'es-PE');
        });
    return baseList;
  }, [basics, basicQuery]);

  const neededBasicsCount = useMemo(
    () => basics.filter((b) => b.needed).length,
    [basics]
  );

  // Fuzzy search over Catalog (fuse.js + NFD accent tolerance)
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

  // Basic handlers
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
    });
    setBasicModalOpen(false);
  };

  // Catalog handlers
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
    });
    setCatalogModalOpen(false);
  };

  // Combo handlers
  const openNewCombo = () => {
    setEditingComboId(null);
    setComboName('');
    setComboItems([]);
    setComboModalOpen(true);
  };

  const openEditCombo = (combo: Combo) => {
    setEditingComboId(combo.id);
    setComboName(combo.name);
    setComboItems(combo.items.map((i) => ({ ...i })));
    setComboModalOpen(true);
  };

  const handleAddComboIngredient = (
    entry: IngredientEntry,
    newCatalogItem?: CatalogItem
  ) => {
    if (newCatalogItem) {
      onSaveCatalogItem(newCatalogItem);
    }
    setComboItems((prev) => [
      ...prev,
      {
        ingredientId: entry.ingredientId,
        name: entry.name,
        category: entry.category,
        quantity: entry.quantity,
        unit: entry.unit,
        note: entry.note,
      },
    ]);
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
    onSaveCombo({
      id: editingComboId ?? createId('combo'),
      name: clean,
      items: comboItems,
    });
    setComboModalOpen(false);
  };

  return (
    <div className="space-y-3.5">
      {shoppingMode && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-800">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 shrink-0 text-slate-700" />
            <span>Base en solo lectura en Modo Compras.</span>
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

      {/* 3 Sub-tabs */}
      <div
        role="tablist"
        aria-label="Secciones de Base"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xs"
      >
        {(
          [
            { id: 'basicos', label: `Básicos (${neededBasicsCount})` },
            { id: 'catalogo', label: `Catálogo (${catalog.length})` },
            { id: 'combos', label: `Combos (${combos.length})` },
          ] as { id: BaseSubTab; label: string }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] rounded-xl px-2 text-xs font-bold transition ${
                active
                  ? 'bg-[#3F5238] text-white shadow-xs'
                  : 'text-stone-700 active:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: BÁSICOS DE LA CASA */}
      {subTab === 'basicos' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Buscar básico de casa..."
                value={basicQuery}
                onChange={(e) => setBasicQuery(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-stone-300 bg-white pl-10 pr-3 text-base text-stone-900 placeholder:text-stone-400"
              />
            </div>
            {!shoppingMode && (
              <button
                type="button"
                onClick={openNewBasic}
                aria-label="Nuevo básico de la casa"
                className="inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-xl bg-[#3F5238] text-white active:bg-[#31412B]"
              >
                <Plus className="h-5 w-5" />
              </button>
            )}
          </div>

          <p className="px-1 text-xs text-stone-600">
            Activa <strong>Falta → Comprar</strong> para enviarlo al instante a Compras bajo <em>Básicos de casa / Parrilla</em>.
          </p>

          <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
            {filteredBasics.map((basic) => (
              <li
                key={basic.id}
                className="flex min-h-[54px] items-center justify-between gap-2 py-1.5 pl-3.5 pr-1.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-stone-900">
                    {basic.name}
                  </p>
                  <p
                    className={`text-xs font-medium ${
                      basic.needed ? 'text-amber-800' : 'text-stone-500'
                    }`}
                  >
                    {basic.needed ? 'Falta → Comprar' : 'OK / En casa'}
                    {basic.note ? ` · ${basic.note}` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={basic.needed}
                    aria-label={`${basic.name}: ${basic.needed ? 'Falta comprar' : 'OK en casa'}`}
                    disabled={shoppingMode}
                    onClick={() => onToggleBasic(basic.id)}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 text-xs font-bold transition disabled:opacity-50 ${
                      basic.needed
                        ? 'border-amber-300 bg-amber-100 text-amber-900'
                        : 'border-stone-200 bg-stone-50 text-stone-600'
                    }`}
                  >
                    <span>{basic.needed ? 'Falta' : 'OK'}</span>
                    <span
                      className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                        basic.needed ? 'bg-amber-600' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                          basic.needed ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>

                  {!shoppingMode && (
                    <button
                      type="button"
                      onClick={() => openEditBasic(basic)}
                      aria-label={`Editar ${basic.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    >
                      <Pencil className="h-4 w-4" />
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
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Buscar ingrediente (ej. plyo, limon, aji)..."
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-stone-300 bg-white pl-10 pr-3 text-base text-stone-900 placeholder:text-stone-400"
              />
            </div>
            {!shoppingMode && (
              <button
                type="button"
                onClick={openNewCatalog}
                aria-label="Crear ingrediente en catálogo"
                className="inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-xl bg-[#3F5238] text-white active:bg-[#31412B]"
              >
                <Plus className="h-5 w-5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filtrar catálogo por categoría"
            value={catalogCategory}
            onChange={(e) =>
              setCatalogCategory(e.target.value as 'Todas' | Category)
            }
            className="min-h-[46px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base font-medium text-stone-800"
          >
            <option value="Todas">Todas las categorías ({catalog.length})</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
            {filteredCatalog.map((item) => (
              <li
                key={item.id}
                className="flex min-h-[52px] items-center justify-between gap-2 pl-3.5 pr-1"
              >
                <div className="min-w-0 flex-1 py-2">
                  <p className="truncate text-sm font-semibold text-stone-900">
                    {item.name}
                  </p>
                  <p className="text-xs text-stone-600">
                    {item.category} · unidad base: <strong>{item.defaultUnit}</strong>
                  </p>
                </div>

                {!shoppingMode && (
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => openEditCatalog(item)}
                      aria-label={`Editar ${item.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCatalogItem(item)}
                      aria-label={`Eliminar ${item.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
            {filteredCatalog.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-stone-500">
                No hay ingredientes que coincidan con la búsqueda.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* SUB-TAB 3: COMBOS */}
      {subTab === 'combos' && (
        <div className="space-y-3">
          {!shoppingMode && (
            <button
              type="button"
              onClick={openNewCombo}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3F5238] px-4 text-sm font-bold text-white shadow-xs active:bg-[#31412B]"
            >
              <Plus className="h-4 w-4" />
              Nuevo combo frecuente
            </button>
          )}

          <div className="space-y-2.5">
            {combos.map((combo) => (
              <div
                key={combo.id}
                className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-stone-900">
                      {combo.name}
                    </h3>
                    <p className="text-xs text-stone-500">
                      {combo.items.length} ingredientes
                    </p>
                  </div>

                  {!shoppingMode && (
                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => openEditCombo(combo)}
                        aria-label={`Editar combo ${combo.name}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCombo(combo)}
                        aria-label={`Eliminar combo ${combo.name}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {combo.items.map((item, idx) => {
                    const qty = formatEntryQuantity(item.quantity, item.unit);
                    return (
                      <span
                        key={`${combo.id}-${idx}`}
                        className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-800"
                      >
                        {item.name}
                        {qty ? ` · ${qty}` : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Basic Create/Edit Sheet */}
      <BottomSheet
        open={basicModalOpen}
        title={editingBasic ? 'Editar básico' : 'Nuevo básico de casa'}
        onClose={() => setBasicModalOpen(false)}
      >
        <form onSubmit={handleSubmitBasic} className="space-y-4">
          <div>
            <label
              htmlFor="basic-name-input"
              className="block text-sm font-semibold text-stone-800"
            >
              Nombre
            </label>
            <input
              id="basic-name-input"
              type="text"
              required
              autoFocus
              value={basicName}
              onChange={(e) => setBasicName(e.target.value)}
              placeholder="Ej. Papel aluminio, Carbón..."
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
            />
          </div>

          <div>
            <label
              htmlFor="basic-note-input"
              className="block text-sm font-semibold text-stone-800"
            >
              Nota corta <span className="font-normal text-stone-500">(opc.)</span>
            </label>
            <input
              id="basic-note-input"
              type="text"
              value={basicNote}
              onChange={(e) => setBasicNote(e.target.value)}
              placeholder="Ej. bolsa de 5 kg"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
            />
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="submit"
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3F5238] text-base font-semibold text-white"
            >
              <Check className="h-5 w-5" />
              Guardar
            </button>
            {editingBasic && (
              <button
                type="button"
                onClick={() => {
                  onDeleteBasic(editingBasic);
                  setBasicModalOpen(false);
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 text-sm font-semibold text-red-800"
              >
                <Trash2 className="h-4 w-4" />
                Eliminar básico
              </button>
            )}
          </div>
        </form>
      </BottomSheet>

      {/* Catalog Create/Edit Sheet */}
      <BottomSheet
        open={catalogModalOpen}
        title={editingCatalog ? 'Editar ingrediente' : 'Nuevo ingrediente'}
        onClose={() => setCatalogModalOpen(false)}
      >
        <form onSubmit={handleSubmitCatalog} className="space-y-4">
          <div>
            <label
              htmlFor="cat-name-input"
              className="block text-sm font-semibold text-stone-800"
            >
              Nombre
            </label>
            <input
              id="cat-name-input"
              type="text"
              required
              autoFocus
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Ej. Palta fuerte"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
            />
          </div>

          <div>
            <label
              htmlFor="cat-category-select"
              className="block text-sm font-semibold text-stone-800"
            >
              Pasillo de supermercado
            </label>
            <select
              id="cat-category-select"
              value={catCategory}
              onChange={(e) => setCatCategory(e.target.value as Category)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900"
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
              className="block text-sm font-semibold text-stone-800"
            >
              Unidad por defecto
            </label>
            <select
              id="cat-unit-select"
              value={catUnit}
              onChange={(e) => setCatUnit(e.target.value as Unit)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3F5238] text-base font-semibold text-white"
          >
            <Check className="h-5 w-5" />
            Guardar ingrediente
          </button>
        </form>
      </BottomSheet>

      {/* Combo Create/Edit Sheet */}
      <BottomSheet
        open={comboModalOpen}
        title={editingComboId ? 'Editar combo' : 'Nuevo combo'}
        onClose={() => setComboModalOpen(false)}
      >
        <form onSubmit={handleSubmitCombo} className="space-y-4">
          <div>
            <label
              htmlFor="edit-combo-name"
              className="block text-sm font-semibold text-stone-800"
            >
              Nombre del combo
            </label>
            <input
              id="edit-combo-name"
              type="text"
              required
              value={comboName}
              onChange={(e) => setComboName(e.target.value)}
              placeholder="Ej. Parrilla clásica"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-stone-800">
                Ingredientes ({comboItems.length})
              </span>
              <button
                type="button"
                onClick={() => setComboItemPickerOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#EDF2EA] px-3 text-xs font-bold text-[#2F4029]"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </div>

            {comboItems.length > 0 ? (
              <ul className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50">
                {comboItems.map((item, idx) => {
                  const qty = formatEntryQuantity(item.quantity, item.unit);
                  return (
                    <li
                      key={`${item.name}-${idx}`}
                      className="flex min-h-[46px] items-center justify-between gap-2 pl-3 pr-1"
                    >
                      <span className="truncate text-sm font-medium text-stone-800">
                        {item.name}
                        {qty ? ` · ${qty}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setComboItems((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label={`Quitar ${item.name}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-stone-400 hover:text-red-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-stone-500">
                Agrega al menos un ingrediente para guardar el combo.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={!comboName.trim() || comboItems.length === 0}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3F5238] text-base font-semibold text-white disabled:opacity-40"
          >
            <Check className="h-5 w-5" />
            Guardar combo
          </button>
        </form>
      </BottomSheet>

      <IngredientPickerModal
        open={comboItemPickerOpen}
        title="Agregar ingrediente al combo"
        catalog={catalog}
        hideAssignee
        onSave={handleAddComboIngredient}
        onSaveMany={handleAddManyComboIngredients}
        onClose={() => setComboItemPickerOpen(false)}
      />
    </div>
  );
}
