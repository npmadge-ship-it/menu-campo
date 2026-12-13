import type { Combo, ComboItem, IngredientEntry, Unit } from '../types';
import { createId } from './textUtils';

const PACKAGED_UNITS: ReadonlySet<Unit> = new Set(['paq', 'botella', 'atado']);

/**
 * Scales a combo ingredient quantity from its reference diner count (default 2)
 * to the target diners using practical kitchen rounding:
 * - g / ml: multiples of 10
 * - kg / L: 1 decimal place
 * - und: nearest 0.5 or whole number
 * - paq / botella / atado: never split (1 for 1–3p when qty<=1; Math.ceil(qty * diners / base) above)
 */
export function scaleQuantityForDiners(
  quantity: number | undefined,
  unit: Unit | undefined,
  diners: number,
  baseDiners = 2
): number | undefined {
  if (quantity === undefined || Number.isNaN(quantity) || quantity <= 0) {
    return undefined;
  }

  const safeDiners = Math.max(1, Math.round(diners));
  const safeBase = Math.max(1, baseDiners);

  if (unit && PACKAGED_UNITS.has(unit)) {
    if (safeDiners <= 3) {
      return Math.max(1, Math.ceil(quantity));
    }
    return Math.ceil((quantity * safeDiners) / safeBase);
  }

  const raw = (quantity * safeDiners) / safeBase;

  if (unit === 'g' || unit === 'ml') {
    return Math.max(10, Math.round(raw / 10) * 10);
  }

  if (unit === 'kg' || unit === 'L') {
    return Math.max(0.1, Math.round(raw * 10) / 10);
  }

  // 'und' or fallback: nearest 0.5
  return Math.max(0.5, Math.round(raw * 2) / 2);
}

export function scaleComboItems(
  items: ComboItem[],
  diners: number,
  baseDiners = 2
): IngredientEntry[] {
  return items.map((item) => {
    const scaledQty = scaleQuantityForDiners(
      item.quantity,
      item.unit,
      diners,
      baseDiners
    );
    return {
      id: createId('ing'),
      ingredientId: item.ingredientId,
      name: item.name,
      category: item.category,
      quantity: scaledQty,
      unit: scaledQty !== undefined ? item.unit : undefined,
      assignee: 'Sin asignar',
      note: item.note,
    };
  });
}

export function formatComboMealTag(combo: Combo): string {
  if (combo.tag) {
    return `${combo.tag} · ${combo.name}`;
  }
  return combo.name;
}
