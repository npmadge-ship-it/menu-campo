import type { Assignee, CatalogItem, Category, IngredientEntry, Unit } from '../types';
import { matchCatalogItemHighConfidence } from './fuzzySearch';
import { createId, normalizeText } from './textUtils';

const UNIT_ALIASES: Record<string, Unit> = {
  g: 'g',
  gr: 'g',
  grs: 'g',
  gramo: 'g',
  gramos: 'g',
  kg: 'kg',
  kgs: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogramo: 'kg',
  kilogramos: 'kg',
  ml: 'ml',
  cc: 'ml',
  mililitro: 'ml',
  mililitros: 'ml',
  l: 'L',
  lt: 'L',
  lts: 'L',
  litro: 'L',
  litros: 'L',
  und: 'und',
  u: 'und',
  un: 'und',
  unid: 'und',
  unidad: 'und',
  unidades: 'und',
  paq: 'paq',
  pqt: 'paq',
  paquete: 'paq',
  paquetes: 'paq',
  atado: 'atado',
  atados: 'atado',
  botella: 'botella',
  botellas: 'botella',
  bot: 'botella',
};

const KNOWN_CATEGORY_HEADERS = new Set([
  'carnes y aves',
  'pescados y mariscos',
  'verduras y frutas',
  'lacteos y huevos',
  'abarrotes y granos',
  'panaderia y congelados',
  'bebidas y hielo',
  'basicos de casa / parrilla',
  'otros',
]);

export interface ParsedIngredient {
  id: string;
  rawLine: string;
  rawName: string;
  name: string;
  ingredientId?: string;
  category: Category;
  quantity?: number;
  unit?: Unit;
  assignee: Assignee;
  note?: string;
  matchedCatalog: boolean;
}

export function normalizeUnitToken(token: string): Unit | null {
  const cleaned = normalizeText(token).replace(/\.+$/, '');
  return UNIT_ALIASES[cleaned] ?? null;
}

function parseQuantityToken(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '½') return 0.5;
  if (trimmed === '¼') return 0.25;
  if (trimmed === '¾') return 0.75;

  const fractionMatch = trimmed.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fractionMatch) {
    const num = Number(fractionMatch[1]);
    const den = Number(fractionMatch[2]);
    if (den > 0 && num > 0) {
      return Math.round((num / den) * 100) / 100;
    }
    return undefined;
  }

  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);
  if (!Number.isNaN(parsed) && parsed > 0) {
    return parsed;
  }
  return undefined;
}

function capitalizeFirst(text: string): string {
  const clean = text.trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/**
 * Strips WhatsApp bullet prefixes, numbering, checkboxes, and leading emojis from a line.
 */
function stripLinePrefix(line: string): string {
  let cleaned = line.trim();
  // Repeatedly strip leading bullets, checkboxes, emojis, and numbering (e.g. "- 🥑 3 paltas")
  for (let i = 0; i < 4; i++) {
    const next = cleaned
      .replace(/^[\u2022\u25AA\u25E6\u00B7•▪◦·*–—-]+\s*/, '')
      .replace(/^\[[ xX]?\]\s*/, '')
      .replace(/^[☐☑✅🛒]\s*/, '')
      .replace(/^(?:\p{Extended_Pictographic}[\uFE0F\u200D]?)+(?:\s+|$)/u, '')
      .replace(/^\d+[.)]\s+/, '')
      .trim();
    if (next === cleaned) break;
    cleaned = next;
  }
  return cleaned;
}

function isLikelyHeaderLine(rawLine: string): boolean {
  const trimmed = rawLine.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('🛒')) return true;
  // Bold WhatsApp section header like *Verduras y frutas*
  if (/^\*[^*]+\*$/.test(trimmed)) {
    const inner = normalizeText(trimmed.slice(1, -1));
    if (KNOWN_CATEGORY_HEADERS.has(inner) || inner.startsWith('compras')) {
      return true;
    }
  }
  const clean = normalizeText(trimmed.replace(/:$/, ''));
  if (trimmed.endsWith(':') && clean.length <= 32) {
    return true;
  }
  if (KNOWN_CATEGORY_HEADERS.has(clean)) {
    return true;
  }
  return false;
}

/**
 * Parses a single-line Peruvian Spanish ingredient string such as:
 * - "400g pollo"
 * - "400 g de pechuga de pollo"
 * - "1.5 kg papa amarilla"
 * - "2 cebollas rojas"
 * - "1 atado culantro"
 * - "2 paq fideos"
 * - "hielo"
 * - "3 paltas (maduras)"
 * - "palta - no muy verde"
 */
export function parseSingleIngredientLine(
  input: string,
  catalog: CatalogItem[] = []
): ParsedIngredient | null {
  const stripped = stripLinePrefix(input);
  if (!stripped) return null;

  let working = stripped;
  let assignee: Assignee = 'Sin asignar';
  const notes: string[] = [];

  // Optional [Nicolás] / [Carmina] bracket tag (e.g. pasted from WhatsApp export)
  working = working.replace(/\[(Nicolás|Nicolas|Carmina)\]/gi, (_, who: string) => {
    assignee = normalizeText(who) === 'nicolas' ? 'Nicolás' : 'Carmina';
    return ' ';
  });

  // Extract trailing dash/em-dash note: "palta - no muy verde" or "palta — madura"
  const dashNoteMatch = working.match(/^(.+?)\s+[–—-]\s+(.+)$/);
  if (dashNoteMatch) {
    working = dashNoteMatch[1].trim();
    const notePart = dashNoteMatch[2].trim();
    if (notePart) notes.push(notePart);
  }

  // Extract parenthetical note(s) at the end: "3 paltas (maduras)"
  // Carefully ignore parentheticals that look like pure quantities "(3 und)" vs notes "(maduras)"
  working = working
    .replace(/\(([^)]+)\)/g, (full, inner: string) => {
      const innerTrim = inner.trim();
      if (!innerTrim) return '';
      // If the parenthetical is a quantity/unit exported from WhatsApp like "Palta (3 und)",
      // leave it for trailing quantity parsing only if no leading quantity exists.
      if (/^(\d+(?:[.,]\d+)?|[½¼¾])\s*[a-zA-ZáéíóúñÁÉÍÓÚÑ.]+$/.test(innerTrim)) {
        const parts = innerTrim.split(/\s+/);
        if (parts.length === 2 && normalizeUnitToken(parts[1])) {
          return full;
        }
      }
      notes.push(innerTrim);
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();

  let quantity: number | undefined;
  let unit: Unit | undefined;

  // Pattern A: Leading quantity + optional attached/spaced unit + optional "de"
  // e.g. "400g pollo", "400 g de pechuga de pollo", "1.5 kg papa amarilla", "2 cebollas rojas"
  const leadingMatch = working.match(
    /^(\d+(?:[.,]\d+)?|\d+\s*\/\s*\d+|[½¼¾])\s*([a-zA-Z.]+)?(?:\s+(.*))?$/
  );

  if (leadingMatch) {
    const qtyCandidate = parseQuantityToken(leadingMatch[1]);
    const maybeUnitToken = leadingMatch[2]?.trim() ?? '';
    const remainder = leadingMatch[3]?.trim() ?? '';

    if (qtyCandidate !== undefined) {
      const normalizedUnit = maybeUnitToken ? normalizeUnitToken(maybeUnitToken) : null;
      if (normalizedUnit) {
        quantity = qtyCandidate;
        unit = normalizedUnit;
        // Strip leading "de " / "del " after unit: "400 g de pollo" -> "pollo"
        working = remainder.replace(/^(?:de|del)\s+/i, '').trim();
      } else {
        // Number was followed directly by the ingredient name: "2 cebollas rojas"
        const combinedName = [maybeUnitToken, remainder].filter(Boolean).join(' ').trim();
        if (combinedName) {
          quantity = qtyCandidate;
          working = combinedName.replace(/^(?:de|del)\s+/i, '').trim();
        }
      }
    }
  } else {
    // Pattern B: Trailing quantity in parentheses or at end, e.g. "Palta (3 und)" or "pollo 400g"
    const trailingParenQty = working.match(
      /^(.+?)\s*\(\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Z.]+)\s*\)$/
    );
    if (trailingParenQty) {
      const parsedQty = parseQuantityToken(trailingParenQty[2]);
      const parsedUnit = normalizeUnitToken(trailingParenQty[3]);
      if (parsedQty !== undefined && parsedUnit) {
        working = trailingParenQty[1].trim();
        quantity = parsedQty;
        unit = parsedUnit;
      }
    } else {
      const trailingQty = working.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*([a-zA-Z.]+)$/);
      if (trailingQty) {
        const parsedQty = parseQuantityToken(trailingQty[2]);
        const parsedUnit = normalizeUnitToken(trailingQty[3]);
        if (parsedQty !== undefined && parsedUnit) {
          working = trailingQty[1].trim();
          quantity = parsedQty;
          unit = parsedUnit;
        }
      }
    }
  }

  const rawName = working.replace(/\s+/g, ' ').trim();
  if (!rawName) return null;

  const catalogHit = matchCatalogItemHighConfidence(rawName, catalog);
  const resolvedName = catalogHit ? catalogHit.item.name : capitalizeFirst(rawName);
  const resolvedCategory: Category = catalogHit ? catalogHit.item.category : 'Otros';

  // If quantity was given without an explicit unit (e.g., "2 cebollas rojas", "3 paltas"),
  // default to catalog's defaultUnit when compatible (or 'und' if catalog unit is mass/vol).
  let resolvedUnit = unit;
  if (quantity !== undefined && !resolvedUnit) {
    const catUnit = catalogHit?.item.defaultUnit;
    if (catUnit && catUnit !== 'g' && catUnit !== 'kg' && catUnit !== 'ml' && catUnit !== 'L') {
      resolvedUnit = catUnit;
    } else {
      resolvedUnit = 'und';
    }
  }

  return {
    id: createId('draft'),
    rawLine: input.trim(),
    rawName,
    name: resolvedName,
    ingredientId: catalogHit?.item.id,
    category: resolvedCategory,
    quantity,
    unit: quantity !== undefined ? resolvedUnit : undefined,
    assignee,
    note: notes.length > 0 ? notes.join(' · ') : undefined,
    matchedCatalog: Boolean(catalogHit),
  };
}

/**
 * Parses multiline text (such as a pasted WhatsApp list with bullets or numbering)
 * into clean ParsedIngredient drafts.
 */
export function parseMultilineIngredients(
  text: string,
  catalog: CatalogItem[] = []
): ParsedIngredient[] {
  const lines = text.split(/\r?\n/);
  const results: ParsedIngredient[] = [];

  for (const line of lines) {
    if (isLikelyHeaderLine(line)) continue;
    const parsed = parseSingleIngredientLine(line, catalog);
    if (parsed) {
      results.push(parsed);
    }
  }

  return results;
}

export function parsedToIngredientEntry(parsed: ParsedIngredient): IngredientEntry {
  return {
    id: createId('ing'),
    ingredientId: parsed.ingredientId,
    name: parsed.name,
    category: parsed.category,
    quantity: parsed.quantity,
    unit: parsed.quantity !== undefined ? parsed.unit : undefined,
    assignee: parsed.assignee,
    note: parsed.note,
  };
}
