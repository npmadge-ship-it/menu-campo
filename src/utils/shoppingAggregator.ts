import {
  CATEGORIES,
  type AggregatedShoppingItem,
  type Assignee,
  type CatalogItem,
  type Category,
  type CategoryId,
  type HouseBasic,
  type IngredientEntry,
  type QuantityFingerprint,
  type ShoppingPriceEstimate,
  type ShoppingSourceTrace,
  type Trip,
  type Unit,
} from '../types';
import { formatSoles, roundCurrency, shouldShowPurchaseFormat } from './budgetUtils';
import { formatShortDay } from './dateUtils';
import { formatCleanNumber, normalizeText } from './textUtils';

const DISCRETE_UNIT_ORDER: Unit[] = ['und', 'paq', 'atado', 'botella'];

/**
 * Returns a complete, deduplicated aisle order falling back to V1 CATEGORIES.
 */
export function resolveAisleOrder(customOrder?: CategoryId[]): Category[] {
  if (!customOrder || customOrder.length === 0) {
    return [...CATEGORIES];
  }
  const validSet = new Set<Category>(CATEGORIES);
  const seen = new Set<Category>();
  const resolved: Category[] = [];

  for (const cat of customOrder) {
    if (validSet.has(cat) && !seen.has(cat)) {
      seen.add(cat);
      resolved.push(cat);
    }
  }
  for (const cat of CATEGORIES) {
    if (!seen.has(cat)) {
      resolved.push(cat);
    }
  }
  return resolved;
}

interface RawBucket {
  key: string;
  ingredientId?: string;
  basicId?: string;
  quickItemId?: string;
  name: string;
  category: Category;
  fingerprint: QuantityFingerprint;
  assignees: Set<Assignee>;
  notes: string[];
  sources: ShoppingSourceTrace[];
}

export function formatEntryQuantity(quantity?: number, unit?: Unit): string {
  if (quantity === undefined || quantity === null || Number.isNaN(quantity) || quantity <= 0) {
    return '';
  }
  const num = formatCleanNumber(quantity);
  return unit ? `${num} ${unit}` : num;
}

export function serializeFingerprint(fp: QuantityFingerprint): string {
  const sortedUnits: Record<string, number> = {};
  for (const key of Object.keys(fp.units).sort()) {
    sortedUnits[key] = Math.round(fp.units[key] * 1000) / 1000;
  }
  return JSON.stringify({
    grams: Math.round(fp.grams * 1000) / 1000,
    ml: Math.round(fp.ml * 1000) / 1000,
    units: sortedUnits,
    noQtyCount: fp.noQtyCount,
  });
}

export function parseFingerprint(snapshot: string | undefined): QuantityFingerprint | null {
  if (!snapshot) return null;
  try {
    const parsed = JSON.parse(snapshot) as Partial<QuantityFingerprint>;
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof parsed.grams === 'number' &&
      typeof parsed.ml === 'number' &&
      typeof parsed.noQtyCount === 'number' &&
      typeof parsed.units === 'object' &&
      parsed.units !== null
    ) {
      return {
        grams: parsed.grams,
        ml: parsed.ml,
        units: parsed.units as Record<string, number>,
        noQtyCount: parsed.noQtyCount,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Delta-Safe comparison: returns true if the current total quantity exceeds
 * or adds new/incompatible items beyond the snapshot saved when checked.
 */
export function hasQuantityIncreased(
  checkedSnapshot: string | undefined,
  current: QuantityFingerprint
): boolean {
  if (!checkedSnapshot) return false;
  const prev = parseFingerprint(checkedSnapshot);
  if (!prev) {
    return checkedSnapshot !== serializeFingerprint(current);
  }

  const EPS = 1e-4;
  if (current.grams > prev.grams + EPS) return true;
  if (current.ml > prev.ml + EPS) return true;
  if (current.noQtyCount > prev.noQtyCount) return true;

  for (const [unit, amount] of Object.entries(current.units)) {
    const prevAmount = prev.units[unit] ?? 0;
    if (amount > prevAmount + EPS) return true;
  }
  return false;
}

/**
 * Computes human-readable "already bought" and "remaining delta" strings
 * when Delta-Safe unchecks an item after more quantity was added.
 */
export function computeDeltaContext(
  checkedSnapshot: string | undefined,
  current: QuantityFingerprint
): { previouslyBoughtDisplay?: string; deltaRemainingDisplay?: string } {
  const prev = parseFingerprint(checkedSnapshot);
  if (!prev) return {};

  const previouslyBoughtDisplay = formatFingerprintDisplay(prev) || undefined;

  const EPS = 1e-4;
  const deltaFp: QuantityFingerprint = {
    grams: Math.max(0, current.grams - prev.grams > EPS ? current.grams - prev.grams : 0),
    ml: Math.max(0, current.ml - prev.ml > EPS ? current.ml - prev.ml : 0),
    units: {},
    noQtyCount: Math.max(0, current.noQtyCount - prev.noQtyCount),
  };

  for (const [unit, amount] of Object.entries(current.units)) {
    const diff = amount - (prev.units[unit] ?? 0);
    if (diff > EPS) {
      deltaFp.units[unit] = diff;
    }
  }

  const deltaDisplay = formatFingerprintDisplay(deltaFp);
  const deltaRemainingDisplay = deltaDisplay
    ? `+${deltaDisplay}`
    : deltaFp.noQtyCount > 0
      ? '+extra'
      : undefined;

  return { previouslyBoughtDisplay, deltaRemainingDisplay };
}

export function formatFingerprintDisplay(fp: QuantityFingerprint): string {
  const parts: string[] = [];

  if (fp.grams > 0) {
    if (fp.grams >= 1000) {
      parts.push(`${formatCleanNumber(fp.grams / 1000)} kg`);
    } else {
      parts.push(`${formatCleanNumber(fp.grams)} g`);
    }
  }

  if (fp.ml > 0) {
    if (fp.ml >= 1000) {
      parts.push(`${formatCleanNumber(fp.ml / 1000)} L`);
    } else {
      parts.push(`${formatCleanNumber(fp.ml)} ml`);
    }
  }

  const orderedUnits = [
    ...DISCRETE_UNIT_ORDER.filter((u) => (fp.units[u] ?? 0) > 0),
    ...Object.keys(fp.units)
      .filter((u) => !DISCRETE_UNIT_ORDER.includes(u as Unit) && fp.units[u] > 0)
      .sort(),
  ];

  for (const unit of orderedUnits) {
    parts.push(`${formatCleanNumber(fp.units[unit])} ${unit}`);
  }

  if (parts.length === 0) {
    return '';
  }

  const joined = parts.join(' + ');
  if (fp.noQtyCount > 0) {
    return `${joined} + extra`;
  }
  return joined;
}

/**
 * Resolves the real unit of a consolidated shopping item BEFORE falling back
 * to `catalog.defaultUnit`, preventing unit corruption when opening `⋯` on migrated items.
 */
export function resolveConsolidatedUnit(
  item: Pick<AggregatedShoppingItem, 'overrideUnit' | 'fingerprint' | 'ingredientId'>,
  catalog: CatalogItem[] = []
): Unit {
  if (item.overrideUnit) {
    return item.overrideUnit;
  }

  const fp = item.fingerprint;
  if (fp.grams > 0) {
    return fp.grams >= 1000 ? 'kg' : 'g';
  }
  if (fp.ml > 0) {
    return fp.ml >= 1000 ? 'L' : 'ml';
  }

  const activeUnit = DISCRETE_UNIT_ORDER.find((u) => (fp.units[u] ?? 0) > 0);
  if (activeUnit) {
    return activeUnit;
  }

  const otherUnit = Object.keys(fp.units).find((u) => fp.units[u] > 0) as Unit | undefined;
  if (otherUnit) {
    return otherUnit;
  }

  if (item.ingredientId) {
    const catItem = catalog.find((c) => c.id === item.ingredientId);
    if (catItem) return catItem.defaultUnit;
  }

  return 'und';
}

function addQuantityToFingerprint(
  fp: QuantityFingerprint,
  quantity?: number,
  unit?: Unit
): void {
  if (quantity === undefined || quantity === null || Number.isNaN(quantity) || quantity <= 0) {
    fp.noQtyCount += 1;
    return;
  }

  if (unit === 'g') {
    fp.grams += quantity;
  } else if (unit === 'kg') {
    fp.grams += quantity * 1000;
  } else if (unit === 'ml') {
    fp.ml += quantity;
  } else if (unit === 'L') {
    fp.ml += quantity * 1000;
  } else {
    const unitKey = unit || 'und';
    fp.units[unitKey] = (fp.units[unitKey] ?? 0) + quantity;
  }
}

function resolveAssignee(assignees: Set<Assignee>): Assignee {
  const specific = [...assignees].filter((a) => a !== 'Sin asignar');
  if (specific.length === 1) {
    return specific[0];
  }
  return 'Sin asignar';
}

export function aggregateShoppingList(
  trip: Trip,
  basics: HouseBasic[],
  catalog: CatalogItem[] = [],
  aisleOrder?: CategoryId[]
): AggregatedShoppingItem[] {
  const buckets = new Map<string, RawBucket>();
  const catalogById = new Map<string, CatalogItem>();
  const catalogByNormalizedName = new Map<string, CatalogItem>();

  for (const item of catalog) {
    catalogById.set(item.id, item);
    catalogByNormalizedName.set(normalizeText(item.name), item);
  }

  const seenNameToKey = new Map<string, string>();

  const pushEntry = (
    entry: IngredientEntry,
    sourceLabel: string,
    isQuickItem = false
  ) => {
    const normalized = normalizeText(entry.name);
    if (!normalized) return;

    let resolvedCatalog: CatalogItem | undefined;
    if (entry.ingredientId) {
      resolvedCatalog = catalogById.get(entry.ingredientId);
    } else {
      resolvedCatalog = catalogByNormalizedName.get(normalized);
    }

    let key: string;
    if (entry.ingredientId) {
      key = `id:${entry.ingredientId}`;
      seenNameToKey.set(normalized, key);
    } else if (resolvedCatalog) {
      key = `id:${resolvedCatalog.id}`;
      seenNameToKey.set(normalized, key);
    } else if (seenNameToKey.has(normalized)) {
      key = seenNameToKey.get(normalized)!;
    } else {
      key = `name:${normalized}`;
    }

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        ingredientId: entry.ingredientId ?? resolvedCatalog?.id,
        quickItemId: isQuickItem ? entry.id : undefined,
        name: resolvedCatalog?.name ?? entry.name.trim(),
        category: resolvedCatalog?.category ?? entry.category ?? 'Otros',
        fingerprint: {
          grams: 0,
          ml: 0,
          units: {},
          noQtyCount: 0,
        },
        assignees: new Set<Assignee>(),
        notes: [],
        sources: [],
      };
      buckets.set(key, bucket);
    } else if (isQuickItem && !bucket.quickItemId) {
      bucket.quickItemId = entry.id;
    }

    addQuantityToFingerprint(bucket.fingerprint, entry.quantity, entry.unit);
    bucket.assignees.add(entry.assignee || 'Sin asignar');

    const cleanNote = entry.note?.trim();
    if (cleanNote && !bucket.notes.includes(cleanNote)) {
      bucket.notes.push(cleanNote);
    }

    bucket.sources.push({
      label: sourceLabel,
      quantityDisplay: formatEntryQuantity(entry.quantity, entry.unit) || 'sin cantidad',
      note: cleanNote,
    });
  };

  // 1. Active meal slots across trip days
  for (const day of trip.days) {
    const dayPrefix = formatShortDay(day.date);
    if (day.almuerzo.enabled) {
      for (const ing of day.almuerzo.ingredients) {
        pushEntry(ing, `${dayPrefix} Almuerzo`);
      }
    }
    if (day.cena.enabled) {
      for (const ing of day.cena.ingredients) {
        pushEntry(ing, `${dayPrefix} Cena`);
      }
    }
  }

  // 2. Trip extras
  for (const extra of trip.extras) {
    pushEntry(extra, 'Extras del viaje');
  }

  // 3. Quick items added directly in Compras
  for (const quick of trip.quickItems) {
    pushEntry(quick, 'Ítem rápido', true);
  }

  // 4. House basics flagged as needed ("Falta -> Comprar")
  for (const basic of basics) {
    if (!basic.needed) continue;
    const key = `basic:${basic.id}`;
    const fp: QuantityFingerprint = {
      grams: 0,
      ml: 0,
      units: {},
      noQtyCount: 0,
    };
    if (basic.defaultQuantity && basic.defaultQuantity > 0) {
      addQuantityToFingerprint(fp, basic.defaultQuantity, basic.defaultUnit);
    } else {
      fp.noQtyCount = 1;
    }
    buckets.set(key, {
      key,
      basicId: basic.id,
      name: basic.name.trim(),
      category: 'Básicos de casa / Parrilla',
      fingerprint: fp,
      assignees: new Set<Assignee>(['Sin asignar']),
      notes: basic.note?.trim() ? [basic.note.trim()] : [],
      sources: [
        {
          label: 'Básico de casa',
          quantityDisplay:
            formatEntryQuantity(basic.defaultQuantity, basic.defaultUnit) || 'reponer',
          note: basic.note?.trim(),
        },
      ],
    });
  }

  const orderedCategories = resolveAisleOrder(aisleOrder);
  const categoryOrder = new Map(orderedCategories.map((cat, idx) => [cat, idx]));

  const items: AggregatedShoppingItem[] = [];
  for (const bucket of buckets.values()) {
    const state = trip.shoppingState[bucket.key];
    const quantitySignature = serializeFingerprint(bucket.fingerprint);
    const autoDisplayQuantity = formatFingerprintDisplay(bucket.fingerprint);
    const hasQtyOverride =
      state?.overrideQuantity !== undefined && state.overrideQuantity > 0;
    const displayQuantity = hasQtyOverride
      ? formatEntryQuantity(state.overrideQuantity, state.overrideUnit)
      : autoDisplayQuantity;

    const wasChecked = Boolean(state?.checked);
    const increased =
      wasChecked && hasQuantityIncreased(state?.checkedQuantitySnapshot, bucket.fingerprint);

    const effectiveChecked = wasChecked && !increased;
    const isUpdated = increased;
    const deltaContext = isUpdated
      ? computeDeltaContext(state?.checkedQuantitySnapshot, bucket.fingerprint)
      : {};

    const assignee =
      state?.overrideAssignee !== undefined
        ? state.overrideAssignee
        : resolveAssignee(bucket.assignees);

    // Anti-misleading-notes rule:
    // Show note on main row ONLY if it's a manual shopping note (overrideNote)
    // OR the item comes from a single origin without multi-day conflicts.
    const note =
      state?.overrideNote !== undefined
        ? state.overrideNote
        : bucket.sources.length === 1
          ? bucket.notes[0] ?? ''
          : '';

    const estimate: ShoppingPriceEstimate | undefined =
      trip.shoppingEstimates?.[bucket.key] ??
      (bucket.ingredientId
        ? catalogById.get(bucket.ingredientId)?.defaultEstimate
        : undefined);

    const inHouseZero = Boolean(state?.inHouseZero);
    const hasCustomCheckoutEst =
      typeof state?.overrideCheckoutPrice === 'number' &&
      Number.isFinite(state.overrideCheckoutPrice) &&
      state.overrideCheckoutPrice >= 0;
    const rawEstCheckout = hasCustomCheckoutEst
      ? state!.overrideCheckoutPrice
      : estimate?.checkoutPrice;
    const estimatedCheckoutPrice = inHouseZero ? 0 : rawEstCheckout;
    const estimatedProratedPrice = inHouseZero ? 0 : estimate?.proratedPrice;
    const actualPrice = inHouseZero
      ? 0
      : typeof state?.actualPrice === 'number' && Number.isFinite(state.actualPrice)
        ? state.actualPrice
        : undefined;

    items.push({
      key: bucket.key,
      ingredientId: bucket.ingredientId,
      basicId: bucket.basicId,
      quickItemId: bucket.quickItemId,
      name: bucket.name,
      category: bucket.category,
      displayQuantity,
      autoDisplayQuantity,
      overrideQuantity: hasQtyOverride ? state?.overrideQuantity : undefined,
      overrideUnit: hasQtyOverride ? state?.overrideUnit : undefined,
      quantitySignature,
      fingerprint: bucket.fingerprint,
      assignee,
      note,
      checked: effectiveChecked,
      isUpdated,
      previouslyBoughtDisplay: deltaContext.previouslyBoughtDisplay,
      deltaRemainingDisplay: deltaContext.deltaRemainingDisplay,
      purchaseFormat: estimate?.purchaseFormat,
      estimatedCheckoutPrice,
      estimatedProratedPrice,
      actualPrice,
      volatile: estimate?.volatile,
      buyNote: estimate?.buyNote,
      inHouseZero,
      sources: bucket.sources,
    });
  }

  items.sort((a, b) => {
    const catDiff = (categoryOrder.get(a.category) ?? 99) - (categoryOrder.get(b.category) ?? 99);
    if (catDiff !== 0) return catDiff;
    return a.name.localeCompare(b.name, 'es-PE', { sensitivity: 'base' });
  });

  return items;
}

/**
 * Generates clean WhatsApp-ready pending shopping list grouped by supermarket aisle.
 */
export function formatShoppingListForWhatsApp(
  tripName: string,
  items: AggregatedShoppingItem[],
  aisleOrder?: CategoryId[]
): string {
  const pending = items.filter((item) => !item.checked && !item.inHouseZero);
  if (pending.length === 0) {
    return `🛒 *${tripName}* — ¡Lista completa! No queda nada pendiente.`;
  }

  const byCategory = new Map<Category, AggregatedShoppingItem[]>();
  for (const item of pending) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }

  const orderedCategories = resolveAisleOrder(aisleOrder);
  const lines: string[] = [`🛒 *Compras — ${tripName}*`, ''];
  let estimatedPendingTotal = 0;

  for (const cat of orderedCategories) {
    const group = byCategory.get(cat);
    if (!group || group.length === 0) continue;
    lines.push(`*${cat}*`);
    for (const item of group) {
      const showFmt = shouldShowPurchaseFormat(item.displayQuantity, item.purchaseFormat);
      const qtyDetail = item.displayQuantity
        ? showFmt
          ? `${item.displayQuantity} · comp. ${item.purchaseFormat}`
          : item.displayQuantity
        : showFmt
          ? item.purchaseFormat!
          : '';
      const qtyPart = qtyDetail ? ` (${qtyDetail})` : '';
      const assigneePart = item.assignee !== 'Sin asignar' ? ` [${item.assignee}]` : '';
      const notePart = item.note ? ` — ${item.note}` : '';
      lines.push(`• ${item.name}${qtyPart}${assigneePart}${notePart}`);

      if (
        typeof item.estimatedCheckoutPrice === 'number' &&
        Number.isFinite(item.estimatedCheckoutPrice)
      ) {
        estimatedPendingTotal += item.estimatedCheckoutPrice;
      }
    }
    lines.push('');
  }

  if (estimatedPendingTotal > 0) {
    lines.push(`💰 Estimado pendiente en caja: ${formatSoles(roundCurrency(estimatedPendingTotal))}`);
  }

  return lines.join('\n').trim();
}
