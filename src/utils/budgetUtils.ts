import type { AggregatedShoppingItem, Category, CategoryId } from '../types';
import { resolveAisleOrder } from './shoppingAggregator';

export function roundCurrency(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Math.abs(rounded) < 0.005 ? 0 : rounded;
}

export function formatSoles(amount: number): string {
  const clean = roundCurrency(amount);
  return `S/ ${clean.toFixed(2)}`;
}

export interface PriceDeltaDisplay {
  label: string;
  diff: number;
  tone: 'saving' | 'over' | 'equal';
}

export function formatPriceDelta(
  actual: number,
  estimated: number
): PriceDeltaDisplay {
  const diff = roundCurrency(actual - estimated);
  if (Math.abs(diff) < 0.01) {
    return { label: 'Igual al est.', diff: 0, tone: 'equal' };
  }
  if (diff < 0) {
    return {
      label: `-S/ ${Math.abs(diff).toFixed(2)} ahorro`,
      diff,
      tone: 'saving',
    };
  }
  return {
    label: `+S/ ${diff.toFixed(2)}`,
    diff,
    tone: 'over',
  };
}

function normalizeUnitSpacing(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Returns true only when `purchaseFormat` adds actionable supermarket packaging
 * or weight info beyond `displayQuantity` (e.g., "350 g" vs "1 bolsa 500 g").
 */
export function shouldShowPurchaseFormat(
  displayQuantity: string,
  purchaseFormat?: string
): boolean {
  const fmt = purchaseFormat?.trim();
  if (!fmt) return false;
  const normFmt = normalizeUnitSpacing(fmt);
  const normQty = normalizeUnitSpacing(displayQuantity || '');
  return normFmt !== normQty;
}

export interface CategoryBudgetRow {
  category: Category;
  itemCount: number;
  pricedCount: number;
  inHouseCount: number;
  estimatedCheckout: number;
  estimatedProrated: number;
  actualTotal: number;
  comparedEstimated: number;
  projectedTotal: number;
}

export interface TripBudgetSummary {
  estimatedCheckoutTotal: number;
  estimatedProratedTotal: number;
  actualTotal: number;
  comparedEstimatedTotal: number;
  projectedCheckoutTotal: number;
  pricedCount: number;
  estimatedItemCount: number;
  inHouseCount: number;
  totalItemCount: number;
  dailyCheckoutAverage: number;
  dailyActualProjectedAverage: number;
  totalPortions: number;
  perPortionCheckout: number;
  perPortionProrated: number;
  byCategory: CategoryBudgetRow[];
}

/**
 * Dynamically aggregates estimated checkout, prorated cost, and actual receipt totals
 * across active shopping list items so partial price entry compares apples-to-apples.
 */
export function computeTripBudgetSummary(
  items: AggregatedShoppingItem[],
  daysCount: number,
  defaultDiners: number,
  aisleOrder?: CategoryId[]
): TripBudgetSummary {
  const orderedCats = resolveAisleOrder(aisleOrder);
  const catBuckets = new Map<Category, CategoryBudgetRow>();

  const getOrCreateRow = (cat: Category): CategoryBudgetRow => {
    let row = catBuckets.get(cat);
    if (!row) {
      row = {
        category: cat,
        itemCount: 0,
        pricedCount: 0,
        inHouseCount: 0,
        estimatedCheckout: 0,
        estimatedProrated: 0,
        actualTotal: 0,
        comparedEstimated: 0,
        projectedTotal: 0,
      };
      catBuckets.set(cat, row);
    }
    return row;
  };

  let estimatedCheckoutTotal = 0;
  let estimatedProratedTotal = 0;
  let actualTotal = 0;
  let comparedEstimatedTotal = 0;
  let projectedCheckoutTotal = 0;
  let pricedCount = 0;
  let estimatedItemCount = 0;
  let inHouseCount = 0;

  for (const item of items) {
    const row = getOrCreateRow(item.category);
    row.itemCount += 1;

    if (item.inHouseZero) {
      inHouseCount += 1;
      row.inHouseCount += 1;
      continue;
    }

    const estCheckout =
      typeof item.estimatedCheckoutPrice === 'number' &&
      Number.isFinite(item.estimatedCheckoutPrice)
        ? item.estimatedCheckoutPrice
        : undefined;
    const estProrated =
      typeof item.estimatedProratedPrice === 'number' &&
      Number.isFinite(item.estimatedProratedPrice)
        ? item.estimatedProratedPrice
        : estCheckout;
    const actual =
      typeof item.actualPrice === 'number' && Number.isFinite(item.actualPrice)
        ? item.actualPrice
        : undefined;

    if (estCheckout !== undefined) {
      estimatedItemCount += 1;
      estimatedCheckoutTotal += estCheckout;
      row.estimatedCheckout = roundCurrency(row.estimatedCheckout + estCheckout);
    }

    if (estProrated !== undefined) {
      estimatedProratedTotal += estProrated;
      row.estimatedProrated = roundCurrency(row.estimatedProrated + estProrated);
    }

    if (actual !== undefined) {
      pricedCount += 1;
      actualTotal += actual;
      row.pricedCount += 1;
      row.actualTotal = roundCurrency(row.actualTotal + actual);

      if (estCheckout !== undefined) {
        comparedEstimatedTotal += estCheckout;
        row.comparedEstimated = roundCurrency(row.comparedEstimated + estCheckout);
      }

      projectedCheckoutTotal += actual;
      row.projectedTotal = roundCurrency(row.projectedTotal + actual);
    } else if (estCheckout !== undefined) {
      projectedCheckoutTotal += estCheckout;
      row.projectedTotal = roundCurrency(row.projectedTotal + estCheckout);
    }
  }

  estimatedCheckoutTotal = roundCurrency(estimatedCheckoutTotal);
  estimatedProratedTotal = roundCurrency(estimatedProratedTotal);
  actualTotal = roundCurrency(actualTotal);
  comparedEstimatedTotal = roundCurrency(comparedEstimatedTotal);
  projectedCheckoutTotal = roundCurrency(projectedCheckoutTotal);

  const safeDays = Math.max(1, daysCount);
  const safeDiners = Math.max(1, defaultDiners);
  const totalPortions = safeDays * 2 * safeDiners;

  const byCategory = orderedCats
    .map((cat) => catBuckets.get(cat))
    .filter((row): row is CategoryBudgetRow => Boolean(row));

  return {
    estimatedCheckoutTotal,
    estimatedProratedTotal,
    actualTotal,
    comparedEstimatedTotal,
    projectedCheckoutTotal,
    pricedCount,
    estimatedItemCount,
    inHouseCount,
    totalItemCount: items.length,
    dailyCheckoutAverage: roundCurrency(estimatedCheckoutTotal / safeDays),
    dailyActualProjectedAverage: roundCurrency(projectedCheckoutTotal / safeDays),
    totalPortions,
    perPortionCheckout: roundCurrency(estimatedCheckoutTotal / totalPortions),
    perPortionProrated: roundCurrency(estimatedProratedTotal / totalPortions),
    byCategory,
  };
}
