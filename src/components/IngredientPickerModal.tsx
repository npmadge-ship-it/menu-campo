import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ClipboardList, Plus, Sparkles, X } from 'lucide-react';
import {
  CATEGORIES,
  UNITS,
  type Assignee,
  type CatalogItem,
  type Category,
  type IngredientEntry,
  type Unit,
} from '../types';
import { searchCatalog } from '../utils/fuzzySearch';
import {
  parseMultilineIngredients,
  parseSingleIngredientLine,
  parsedToIngredientEntry,
  type ParsedIngredient,
} from '../utils/ingredientParser';
import { formatEntryQuantity } from '../utils/shoppingAggregator';
import { createId, normalizeText } from '../utils/textUtils';
import { BottomSheet } from './BottomSheet';

interface IngredientPickerModalProps {
  open: boolean;
  title: string;
  catalog: CatalogItem[];
  initialEntry?: IngredientEntry | null;
  hideAssignee?: boolean;
  onSave: (entry: IngredientEntry, newCatalogItem?: CatalogItem) => void;
  onSaveMany?: (entries: IngredientEntry[], newCatalogItems?: CatalogItem[]) => void;
  onClose: () => void;
}

const ASSIGNEE_OPTIONS: Assignee[] = ['Sin asignar', 'Nicolás', 'Carmina'];

export function IngredientPickerModal({
  open,
  title,
  catalog,
  initialEntry,
  hideAssignee = false,
  onSave,
  onSaveMany,
  onClose,
}: IngredientPickerModalProps) {
  const isEditing = Boolean(initialEntry);

  // Single-box / multiline quick input state (used when creating new items)
  const [quickInput, setQuickInput] = useState('');
  const [discardedIds, setDiscardedIds] = useState<Set<string>>(new Set());
  const [manualCatalogOverride, setManualCatalogOverride] = useState<CatalogItem | null>(null);
  const [showFineOptions, setShowFineOptions] = useState(false);

  // Fine-grained fields (always shown when editing an existing entry, or toggled when adding)
  const [name, setName] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string | undefined>(undefined);
  const [category, setCategory] = useState<Category>('Otros');
  const [quantityText, setQuantityText] = useState('');
  const [unit, setUnit] = useState<Unit>('und');
  const [assignee, setAssignee] = useState<Assignee>('Sin asignar');
  const [note, setNote] = useState('');
  const [saveToCatalog, setSaveToCatalog] = useState(true);

  const quickInputRef = useRef<HTMLTextAreaElement>(null);
  const editNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDiscardedIds(new Set());
    setManualCatalogOverride(null);

    if (initialEntry) {
      setName(initialEntry.name);
      setSelectedCatalogId(initialEntry.ingredientId);
      setCategory(initialEntry.category);
      setQuantityText(
        initialEntry.quantity !== undefined ? String(initialEntry.quantity) : ''
      );
      setUnit(initialEntry.unit ?? 'und');
      setAssignee(initialEntry.assignee ?? 'Sin asignar');
      setNote(initialEntry.note ?? '');
      setSaveToCatalog(false);
      setShowFineOptions(true);
      setQuickInput('');
      window.setTimeout(() => editNameInputRef.current?.focus(), 60);
    } else {
      setQuickInput('');
      setName('');
      setSelectedCatalogId(undefined);
      setCategory('Otros');
      setQuantityText('');
      setUnit('und');
      setAssignee('Sin asignar');
      setNote('');
      setSaveToCatalog(true);
      setShowFineOptions(false);
      window.setTimeout(() => quickInputRef.current?.focus(), 60);
    }
  }, [open, initialEntry]);

  // Detect multiline paste (2+ non-empty lines)
  const rawLines = useMemo(
    () =>
      quickInput
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [quickInput]
  );
  const isMultiline = !isEditing && rawLines.length > 1;

  const parsedMultiline = useMemo(() => {
    if (!isMultiline) return [];
    return parseMultilineIngredients(quickInput, catalog);
  }, [isMultiline, quickInput, catalog]);

  const activeMultilineDrafts = useMemo(
    () => parsedMultiline.filter((d) => !discardedIds.has(d.id)),
    [parsedMultiline, discardedIds]
  );

  // Single-line live parsing
  const singleParsed: ParsedIngredient | null = useMemo(() => {
    if (isEditing || isMultiline || !quickInput.trim()) return null;
    const base = parseSingleIngredientLine(quickInput, catalog);
    if (!base) return null;
    if (manualCatalogOverride) {
      return {
        ...base,
        ingredientId: manualCatalogOverride.id,
        name: manualCatalogOverride.name,
        category: manualCatalogOverride.category,
        unit:
          base.quantity !== undefined
            ? base.unit ?? manualCatalogOverride.defaultUnit
            : undefined,
        matchedCatalog: true,
      };
    }
    return base;
  }, [isEditing, isMultiline, quickInput, catalog, manualCatalogOverride]);

  // Fuzzy catalog suggestions (powered by fuse.js!)
  const searchQueryForSuggestions = isEditing
    ? name
    : singleParsed?.rawName ?? quickInput;

  const suggestions = useMemo(() => {
    if (isMultiline) return [];
    return searchCatalog(catalog, searchQueryForSuggestions, 6);
  }, [catalog, searchQueryForSuggestions, isMultiline]);

  const isCustomSingleNew = Boolean(
    !isEditing &&
      !isMultiline &&
      singleParsed &&
      !singleParsed.matchedCatalog &&
      !manualCatalogOverride
  );

  const handleSelectCatalogSuggestion = (item: CatalogItem) => {
    if (isEditing) {
      setName(item.name);
      setSelectedCatalogId(item.id);
      setCategory(item.category);
      setUnit(item.defaultUnit);
      return;
    }

    // Preserve any quantity/unit/note typed in the 1-box input while snapping to the catalog item!
    setManualCatalogOverride(item);
    setCategory(item.category);
    setUnit(singleParsed?.unit ?? item.defaultUnit);
    if (!quickInput.trim()) {
      setQuickInput(item.name);
    } else if (singleParsed) {
      const qtyPart =
        singleParsed.quantity !== undefined
          ? `${singleParsed.quantity}${singleParsed.unit ? ` ${singleParsed.unit}` : ''} `
          : '';
      const notePart = singleParsed.note ? ` (${singleParsed.note})` : '';
      setQuickInput(`${qtyPart}${item.name}${notePart}`);
    }
  };

  const handleDiscardLine = (id: string) => {
    setDiscardedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleSubmitMultiline = () => {
    if (activeMultilineDrafts.length === 0) return;
    const entries: IngredientEntry[] = [];
    const newCatalogItems: CatalogItem[] = [];

    for (const draft of activeMultilineDrafts) {
      let entry = parsedToIngredientEntry({
        ...draft,
        assignee: draft.assignee !== 'Sin asignar' ? draft.assignee : assignee,
      });

      if (!draft.matchedCatalog && saveToCatalog) {
        const alreadyQueued = newCatalogItems.find(
          (c) => normalizeText(c.name) === normalizeText(entry.name)
        );
        if (alreadyQueued) {
          entry = { ...entry, ingredientId: alreadyQueued.id };
        } else {
          const newCat: CatalogItem = {
            id: createId('cat'),
            name: entry.name,
            category: entry.category,
            defaultUnit: entry.unit ?? 'und',
          };
          newCatalogItems.push(newCat);
          entry = { ...entry, ingredientId: newCat.id };
        }
      }
      entries.push(entry);
    }

    if (onSaveMany) {
      onSaveMany(entries, newCatalogItems.length > 0 ? newCatalogItems : undefined);
    } else {
      entries.forEach((entry, idx) => {
        onSave(entry, idx === 0 ? newCatalogItems[0] : undefined);
      });
    }
    onClose();
  };

  const handleSubmitSingleQuick = () => {
    if (!singleParsed) return;

    const finalNote = note.trim() || singleParsed.note;
    const finalAssignee =
      assignee !== 'Sin asignar' ? assignee : singleParsed.assignee;
    const parsedOverrideQty = quantityText.trim()
      ? Number(quantityText.replace(',', '.'))
      : undefined;
    const finalQty =
      showFineOptions &&
      parsedOverrideQty !== undefined &&
      !Number.isNaN(parsedOverrideQty) &&
      parsedOverrideQty > 0
        ? parsedOverrideQty
        : singleParsed.quantity;
    const finalUnit =
      finalQty !== undefined
        ? (showFineOptions ? unit : singleParsed.unit) ?? 'und'
        : undefined;

    let finalCatalogId = singleParsed.ingredientId;
    const finalCategory = singleParsed.matchedCatalog
      ? singleParsed.category
      : category;
    let newCatalogItem: CatalogItem | undefined;

    if (!finalCatalogId && saveToCatalog) {
      finalCatalogId = createId('cat');
      newCatalogItem = {
        id: finalCatalogId,
        name: singleParsed.name,
        category: finalCategory,
        defaultUnit: finalUnit ?? 'und',
      };
    }

    const entry: IngredientEntry = {
      id: createId('ing'),
      ingredientId: finalCatalogId,
      name: singleParsed.name,
      category: finalCategory,
      quantity: finalQty,
      unit: finalUnit,
      assignee: finalAssignee,
      note: finalNote || undefined,
    };

    onSave(entry, newCatalogItem);
    onClose();
  };

  const handleSubmitEdit = () => {
    const cleanName = name.trim();
    if (!cleanName || !initialEntry) return;

    const parsedQty = quantityText.trim()
      ? Number(quantityText.replace(',', '.'))
      : undefined;
    const validQty =
      parsedQty !== undefined && !Number.isNaN(parsedQty) && parsedQty > 0
        ? parsedQty
        : undefined;

    const entry: IngredientEntry = {
      id: initialEntry.id,
      ingredientId: selectedCatalogId,
      name: cleanName,
      category,
      quantity: validQty,
      unit: validQty !== undefined ? unit : undefined,
      assignee,
      note: note.trim() || undefined,
    };
    onSave(entry);
    onClose();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEditing) {
      handleSubmitEdit();
    } else if (isMultiline) {
      handleSubmitMultiline();
    } else {
      handleSubmitSingleQuick();
    }
  };

  return (
    <BottomSheet open={open} title={title} onClose={onClose}>
      <form onSubmit={handleFormSubmit} className="space-y-4">
        {!isEditing ? (
          <>
            {/* 1-Box Rapid Input + WhatsApp Multiline Paste */}
            <div>
              <label
                htmlFor="quick-ingredient-box"
                className="flex items-center justify-between text-sm font-semibold text-stone-800"
              >
                <span>Escribe rápido o pega una lista</span>
                <span className="text-[11px] font-medium text-stone-500">
                  1 línea o varias
                </span>
              </label>
              <div className="relative mt-1.5">
                <textarea
                  ref={quickInputRef}
                  id="quick-ingredient-box"
                  rows={isMultiline ? 4 : 2}
                  placeholder='Ej. "400g pollo", "3 paltas (maduras)" o pega de WhatsApp...'
                  value={quickInput}
                  onChange={(e) => {
                    setQuickInput(e.target.value);
                    setManualCatalogOverride(null);
                    setDiscardedIds(new Set());
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !isMultiline) {
                      e.preventDefault();
                      if (singleParsed) handleSubmitSingleQuick();
                    }
                  }}
                  className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 pr-10 text-base text-stone-900 placeholder:text-stone-400 focus:border-[#3F5238] focus:outline-none focus:ring-2 focus:ring-[#3F5238]/20"
                />
                {quickInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickInput('');
                      setManualCatalogOverride(null);
                      setDiscardedIds(new Set());
                      quickInputRef.current?.focus();
                    }}
                    aria-label="Limpiar texto"
                    className="absolute right-1 top-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-stone-400 hover:text-stone-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Live single-line parsed badge */}
              {singleParsed && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#C9D8C2] bg-[#EDF2EA]/60 px-3 py-2 text-xs">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#3F5238]" />
                  <span className="font-bold text-stone-900">{singleParsed.name}</span>
                  {singleParsed.quantity !== undefined && (
                    <span className="rounded-md bg-white px-1.5 py-0.5 font-bold text-[#2F4029]">
                      {formatEntryQuantity(singleParsed.quantity, singleParsed.unit)}
                    </span>
                  )}
                  <span className="text-stone-600">
                    · {singleParsed.matchedCatalog ? singleParsed.category : category}
                  </span>
                  {singleParsed.note && (
                    <span className="italic text-stone-600">
                      ({singleParsed.note})
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Multiline WhatsApp Preview */}
            {isMultiline && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#2F4029]">
                    <ClipboardList className="h-4 w-4" />
                    Vista previa ({activeMultilineDrafts.length} ítems)
                  </span>
                  {discardedIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setDiscardedIds(new Set())}
                      className="min-h-[36px] text-xs font-semibold text-[#3F5238] underline"
                    >
                      Restaurar descartados
                    </button>
                  )}
                </div>

                <ul className="max-h-56 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50">
                  {activeMultilineDrafts.map((draft) => {
                    const qty = formatEntryQuantity(draft.quantity, draft.unit);
                    return (
                      <li
                        key={draft.id}
                        className="flex min-h-[48px] items-center justify-between gap-2 pl-3 pr-1 py-1.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="text-sm font-semibold text-stone-900">
                              {draft.name}
                            </span>
                            {qty && (
                              <span className="rounded-md bg-[#EDF2EA] px-1.5 py-0.5 text-xs font-bold text-[#2F4029]">
                                {qty}
                              </span>
                            )}
                            {!draft.matchedCatalog && (
                              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                Nuevo
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-stone-500">
                            {draft.category}
                            {draft.note ? ` · ${draft.note}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDiscardLine(draft.id)}
                          aria-label={`Descartar ${draft.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Fuzzy catalog suggestions for single line */}
            {!isMultiline && suggestions.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-stone-500">
                  Sugerencias del catálogo (tolera errores de dedo)
                </p>
                <div className="max-h-44 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200 bg-white">
                  {suggestions.map((item) => {
                    const isMatched = singleParsed?.ingredientId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectCatalogSuggestion(item)}
                        className={`flex min-h-[46px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm ${
                          isMatched
                            ? 'bg-[#EDF2EA] font-semibold text-[#2F4029]'
                            : 'bg-white text-stone-800 active:bg-stone-100'
                        }`}
                      >
                        <span className="truncate font-medium">{item.name}</span>
                        <span className="shrink-0 text-xs text-stone-500">
                          {item.category} · {item.defaultUnit}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Category selector when creating an unmatched new single item */}
            {isCustomSingleNew && (
              <div className="space-y-2 rounded-xl border border-[#C9D8C2] bg-[#EDF2EA]/40 p-3">
                <div>
                  <label
                    htmlFor="ing-cat-select"
                    className="block text-xs font-semibold text-[#2F4029]"
                  >
                    Pasillo para &ldquo;{singleParsed?.name}&rdquo;
                  </label>
                  <select
                    id="ing-cat-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex min-h-[40px] items-center gap-2.5 text-sm text-stone-800">
                  <input
                    type="checkbox"
                    checked={saveToCatalog}
                    onChange={(e) => setSaveToCatalog(e.target.checked)}
                    className="h-5 w-5 rounded border-stone-300 accent-[#3F5238]"
                  />
                  Guardar en mi Catálogo
                </label>
              </div>
            )}

            {/* Optional fine options disclosure (keeps 1-box entry friction-free!) */}
            {!isMultiline && (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    if (!showFineOptions && singleParsed) {
                      setQuantityText(
                        singleParsed.quantity !== undefined
                          ? String(singleParsed.quantity)
                          : ''
                      );
                      setUnit(singleParsed.unit ?? 'und');
                      setNote(singleParsed.note ?? '');
                    }
                    setShowFineOptions((v) => !v);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
                >
                  {showFineOptions ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                  {showFineOptions
                    ? 'Ocultar detalles opcionales'
                    : 'Ajustar responsable, unidad o nota (opcional)'}
                </button>
              </div>
            )}

            {showFineOptions && !isMultiline && (
              <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="fine-qty-input"
                      className="block text-xs font-semibold text-stone-700"
                    >
                      Cantidad
                    </label>
                    <input
                      id="fine-qty-input"
                      type="text"
                      inputMode="decimal"
                      placeholder="Ej. 400"
                      value={quantityText}
                      onChange={(e) => setQuantityText(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="fine-unit-select"
                      className="block text-xs font-semibold text-stone-700"
                    >
                      Unidad
                    </label>
                    <select
                      id="fine-unit-select"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value as Unit)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-base text-stone-900"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {!hideAssignee && (
                  <div>
                    <span className="block text-xs font-semibold text-stone-700">
                      Responsable
                    </span>
                    <div className="mt-1 grid grid-cols-3 gap-1.5">
                      {ASSIGNEE_OPTIONS.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setAssignee(option)}
                          className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold ${
                            assignee === option
                              ? 'border-[#3F5238] bg-[#3F5238] text-white'
                              : 'border-stone-200 bg-white text-stone-700'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="fine-note-input"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Nota corta
                  </label>
                  <input
                    id="fine-note-input"
                    type="text"
                    maxLength={80}
                    placeholder="Ej. maduras, sin pepas..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={
                isMultiline ? activeMultilineDrafts.length === 0 : !singleParsed
              }
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3F5238] px-4 text-base font-semibold text-white shadow-xs active:bg-[#31412B] disabled:opacity-40"
            >
              <Plus className="h-5 w-5" />
              {isMultiline
                ? `Agregar ${activeMultilineDrafts.length} ingredientes`
                : 'Agregar ingrediente'}
            </button>
          </>
        ) : (
          /* Fine editing mode for an existing ingredient entry */
          <>
            <div>
              <label
                htmlFor="edit-ing-name"
                className="block text-sm font-semibold text-stone-800"
              >
                Ingrediente *
              </label>
              <input
                ref={editNameInputRef}
                id="edit-ing-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSelectedCatalogId(undefined);
                }}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="edit-ing-qty"
                  className="block text-sm font-semibold text-stone-800"
                >
                  Cantidad
                </label>
                <input
                  id="edit-ing-qty"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ej. 400"
                  value={quantityText}
                  onChange={(e) => setQuantityText(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-ing-unit"
                  className="block text-sm font-semibold text-stone-800"
                >
                  Unidad
                </label>
                <select
                  id="edit-ing-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as Unit)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-900"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!hideAssignee && (
              <div>
                <span className="block text-sm font-semibold text-stone-800">
                  Responsable
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {ASSIGNEE_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setAssignee(option)}
                      className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold ${
                        assignee === option
                          ? 'border-[#3F5238] bg-[#3F5238] text-white'
                          : 'border-stone-200 bg-white text-stone-700'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="edit-ing-note"
                className="block text-sm font-semibold text-stone-800"
              >
                Nota corta
              </label>
              <input
                id="edit-ing-note"
                type="text"
                maxLength={80}
                placeholder="Ej. madura, sin hueso..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900"
              />
            </div>

            <button
              type="submit"
              disabled={!name.trim()}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3F5238] px-4 text-base font-semibold text-white active:bg-[#31412B] disabled:opacity-40"
            >
              <Check className="h-5 w-5" />
              Guardar cambios
            </button>
          </>
        )}
      </form>
    </BottomSheet>
  );
}
