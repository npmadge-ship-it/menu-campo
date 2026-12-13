/**
 * Normalizes Spanish text for accent-insensitive and whitespace-insensitive matching.
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formats numbers cleanly with at most 2 decimals and no unnecessary trailing zeros.
 */
export function formatCleanNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }
  return rounded.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Generates a short collision-resistant ID without requiring crypto.randomUUID on older WebViews.
 */
export function createId(prefix = 'id'): string {
  const randomPart = Math.random().toString(36).slice(2, 9);
  const timePart = Date.now().toString(36);
  return `${prefix}-${timePart}-${randomPart}`;
}
