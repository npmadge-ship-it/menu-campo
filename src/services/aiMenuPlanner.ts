import {
  CATEGORIES,
  QUICK_MEAL_TAGS,
  UNITS,
  type CatalogItem,
  type Category,
  type IngredientEntry,
  type QuickMealTag,
  type Trip,
  type TripDay,
  type Unit,
} from '../types';
import { formatISODate, parseLocalDate } from '../utils/dateUtils';
import { fuzzySearchItems } from '../utils/fuzzySearch';
import { createId, normalizeText } from '../utils/textUtils';

export const GEMINI_KEY_STORAGE_KEY = 'menu_campo_gemini_key';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const REQUEST_TIMEOUT_MS = 20000;
const STRICT_FUZZY_SCORE_THRESHOLD = 0.25;

export type GeminiKeyTestResult =
  | { status: 'valid' }
  | { status: 'invalid_key'; message: string }
  | { status: 'rate_limited'; message: string }
  | { status: 'offline'; message: string }
  | { status: 'error'; message: string };

export type AiPlanApplyMode = 'append' | 'replace';

export type AiPlannerErrorCode =
  | 'missing_key'
  | 'offline'
  | 'invalid_key'
  | 'rate_limited'
  | 'timeout'
  | 'invalid_json'
  | 'error';

export class AiPlannerError extends Error {
  readonly code: AiPlannerErrorCode;

  constructor(code: AiPlannerErrorCode, message: string) {
    super(message);
    this.name = 'AiPlannerError';
    this.code = code;
  }
}

export interface RawAiIngredient {
  name: string;
  quantity?: number;
  unit?: Unit;
  category: Category;
  note?: string;
}

export interface RawAiMeal {
  title?: string;
  tags?: QuickMealTag[];
  ingredients: RawAiIngredient[];
}

export interface RawAiDay {
  label?: string;
  almuerzo?: RawAiMeal;
  cena?: RawAiMeal;
}

export interface RawAiPlan {
  days: RawAiDay[];
  extras: RawAiIngredient[];
}

export interface MappedAiPlan {
  days: TripDay[];
  extras: IngredientEntry[];
  newCatalogItems: CatalogItem[];
  totalMeals: number;
  totalIngredients: number;
}

export function getGeminiApiKey(): string {
  try {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setGeminiApiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors safely
  }
}

export function clearGeminiApiKey(): void {
  try {
    window.localStorage.removeItem(GEMINI_KEY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Zero-cost API key validation using GET model metadata with x-goog-api-key header.
 */
export async function testGeminiApiKey(
  apiKey: string,
  fetchFn: typeof fetch = fetch
): Promise<GeminiKeyTestResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return { status: 'invalid_key', message: 'Ingresa una clave primero.' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', message: 'Sin conexión a internet.' };
  }

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetchFn(`${GEMINI_BASE_URL}/${GEMINI_MODEL}`, {
      method: 'GET',
      headers: {
        'x-goog-api-key': cleanKey,
      },
      signal: controller.signal,
    });

    if (res.ok) {
      return { status: 'valid' };
    }
    if (res.status === 401 || res.status === 403) {
      return {
        status: 'invalid_key',
        message: 'Clave inválida o sin permisos para Gemini.',
      };
    }
    if (res.status === 429) {
      return {
        status: 'rate_limited',
        message: 'Límite de cuota alcanzado temporalmente. Intenta en un minuto.',
      };
    }
    return {
      status: 'error',
      message: `Error al verificar la clave (HTTP ${res.status}).`,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'error', message: 'Tiempo de espera agotado al probar la clave.' };
    }
    return { status: 'offline', message: 'No se pudo conectar con Google AI.' };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

const INGREDIENT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    quantity: { type: 'NUMBER' },
    unit: { type: 'STRING', enum: [...UNITS] },
    category: { type: 'STRING', enum: [...CATEGORIES] },
    note: { type: 'STRING' },
  },
  required: ['name', 'category'],
};

const MEAL_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    tags: {
      type: 'ARRAY',
      items: { type: 'STRING', enum: [...QUICK_MEAL_TAGS] },
    },
    ingredients: {
      type: 'ARRAY',
      items: INGREDIENT_SCHEMA,
    },
  },
  required: ['ingredients'],
};

export const MENU_PLAN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    days: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          almuerzo: MEAL_SCHEMA,
          cena: MEAL_SCHEMA,
        },
      },
    },
    extras: {
      type: 'ARRAY',
      items: INGREDIENT_SCHEMA,
    },
  },
  required: ['days', 'extras'],
};

const VALID_UNITS = new Set<string>(UNITS);
const VALID_CATEGORIES = new Set<string>(CATEGORIES);
const VALID_TAGS = new Set<string>(QUICK_MEAL_TAGS);

function sanitizeAiIngredient(raw: unknown): RawAiIngredient | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return null;

  const rawQty = typeof obj.quantity === 'number' && !Number.isNaN(obj.quantity) && obj.quantity > 0
    ? obj.quantity
    : undefined;
  const rawUnit =
    typeof obj.unit === 'string' && VALID_UNITS.has(obj.unit)
      ? (obj.unit as Unit)
      : undefined;
  const category =
    typeof obj.category === 'string' && VALID_CATEGORIES.has(obj.category)
      ? (obj.category as Category)
      : 'Otros';
  const note =
    typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim().slice(0, 80) : undefined;

  return {
    name,
    quantity: rawQty,
    unit: rawQty !== undefined ? rawUnit ?? 'und' : undefined,
    category,
    note,
  };
}

function sanitizeAiMeal(raw: unknown): RawAiMeal | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 90) : undefined;
  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is QuickMealTag => typeof t === 'string' && VALID_TAGS.has(t))
    : undefined;
  const ingredients = Array.isArray(obj.ingredients)
    ? obj.ingredients
        .map((i) => sanitizeAiIngredient(i))
        .filter((i): i is RawAiIngredient => i !== null)
    : [];

  if (!title && (!tags || tags.length === 0) && ingredients.length === 0) {
    return undefined;
  }

  return { title, tags, ingredients };
}

export function validateRawAiPlan(raw: unknown): RawAiPlan {
  if (!raw || typeof raw !== 'object') {
    throw new AiPlannerError('invalid_json', 'La respuesta de Gemini no tiene un formato válido.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.days) && !Array.isArray(obj.extras)) {
    throw new AiPlannerError('invalid_json', 'La respuesta de Gemini no incluyó días ni extras.');
  }

  const days: RawAiDay[] = Array.isArray(obj.days)
    ? obj.days
        .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
        .map((d) => ({
          label: typeof d.label === 'string' ? d.label.trim() : undefined,
          almuerzo: sanitizeAiMeal(d.almuerzo),
          cena: sanitizeAiMeal(d.cena),
        }))
        .filter((d) => Boolean(d.almuerzo || d.cena))
    : [];

  const extras: RawAiIngredient[] = Array.isArray(obj.extras)
    ? obj.extras
        .map((e) => sanitizeAiIngredient(e))
        .filter((e): e is RawAiIngredient => e !== null)
    : [];

  if (days.length === 0 && extras.length === 0) {
    throw new AiPlannerError(
      'invalid_json',
      'No se detectaron comidas ni ingredientes en el texto ingresado.'
    );
  }

  return { days, extras };
}

/**
 * Matches a raw AI ingredient name strictly against the catalog (score <= 0.25)
 * to avoid false positives like "salmón" -> "limón".
 */
export function matchCatalogStrict(
  rawName: string,
  catalog: CatalogItem[]
): CatalogItem | null {
  const norm = normalizeText(rawName);
  if (!norm || norm.length < 2) return null;

  const exact = catalog.find((c) => normalizeText(c.name) === norm);
  if (exact) return exact;

  const hits = fuzzySearchItems(catalog, norm, (item) => item.name, 1);
  if (hits.length > 0 && hits[0].score <= STRICT_FUZZY_SCORE_THRESHOLD) {
    return hits[0].item;
  }
  return null;
}

function addDays(isoDate: string, offset: number): string {
  const dt = parseLocalDate(isoDate);
  dt.setDate(dt.getDate() + offset);
  return formatISODate(dt);
}

function buildMealTag(meal: RawAiMeal): string {
  const primaryTag = meal.tags?.[0];
  const title = meal.title?.trim() ?? '';
  if (primaryTag && title) {
    if (normalizeText(title) === normalizeText(primaryTag)) return primaryTag;
    return `${primaryTag} · ${title}`;
  }
  if (primaryTag) return primaryTag;
  return title;
}

/**
 * Maps a validated RawAiPlan into TripDays, Extras, and any newly created CatalogItems
 * using strict fuzzy matching (score <= 0.25) and sequential dates based on mode.
 */
export function mapAiPlanToTripDelta(
  plan: RawAiPlan,
  existingTrip: Trip,
  catalog: CatalogItem[],
  mode: AiPlanApplyMode
): MappedAiPlan {
  const workingCatalog = [...catalog];
  const newCatalogItems: CatalogItem[] = [];
  let totalIngredients = 0;

  const mapIngredient = (raw: RawAiIngredient): IngredientEntry => {
    totalIngredients += 1;
    const matched = matchCatalogStrict(raw.name, workingCatalog);
    if (matched) {
      return {
        id: createId('ing'),
        ingredientId: matched.id,
        name: matched.name,
        category: matched.category,
        quantity: raw.quantity,
        unit: raw.quantity !== undefined ? raw.unit ?? matched.defaultUnit : undefined,
        assignee: 'Sin asignar',
        note: raw.note,
      };
    }

    const created: CatalogItem = {
      id: createId('cat'),
      name: raw.name,
      category: raw.category,
      defaultUnit: raw.unit ?? 'und',
    };
    workingCatalog.push(created);
    newCatalogItems.push(created);

    return {
      id: createId('ing'),
      ingredientId: created.id,
      name: created.name,
      category: created.category,
      quantity: raw.quantity,
      unit: raw.quantity !== undefined ? raw.unit ?? created.defaultUnit : undefined,
      assignee: 'Sin asignar',
      note: raw.note,
    };
  };

  const baseDate =
    mode === 'append' && existingTrip.days.length > 0
      ? addDays(existingTrip.days[existingTrip.days.length - 1].date, 1)
      : existingTrip.startDate || formatISODate(new Date());

  let totalMeals = 0;
  const days: TripDay[] = plan.days.map((day, idx) => {
    const date = addDays(baseDate, idx);
    const hasAlmuerzo = Boolean(day.almuerzo);
    const hasCena = Boolean(day.cena);
    if (hasAlmuerzo) totalMeals += 1;
    if (hasCena) totalMeals += 1;

    return {
      date,
      almuerzo: {
        id: createId('meal'),
        type: 'almuerzo',
        enabled: hasAlmuerzo,
        diners: existingTrip.defaultDiners,
        tag: day.almuerzo ? buildMealTag(day.almuerzo) : '',
        ingredients: day.almuerzo ? day.almuerzo.ingredients.map(mapIngredient) : [],
      },
      cena: {
        id: createId('meal'),
        type: 'cena',
        enabled: hasCena,
        diners: existingTrip.defaultDiners,
        tag: day.cena ? buildMealTag(day.cena) : '',
        ingredients: day.cena ? day.cena.ingredients.map(mapIngredient) : [],
      },
    };
  });

  const extras: IngredientEntry[] = plan.extras.map(mapIngredient);

  return {
    days,
    extras,
    newCatalogItems,
    totalMeals,
    totalIngredients,
  };
}

/**
 * Applies a mapped AI plan to a Trip while preserving `shoppingState` so Delta-Safe
 * automatically unchecks and flags items whose quantity increased.
 */
export function applyMappedAiPlanToTrip(
  existingTrip: Trip,
  mapped: MappedAiPlan,
  mode: AiPlanApplyMode
): Trip {
  const now = new Date().toISOString();
  const nextDays =
    mode === 'append' ? [...existingTrip.days, ...mapped.days] : mapped.days;
  const safeDays = nextDays.length > 0 ? nextDays : existingTrip.days;
  const nextExtras =
    mode === 'append'
      ? [...existingTrip.extras, ...mapped.extras]
      : mapped.extras;

  return {
    ...existingTrip,
    startDate: safeDays[0]?.date ?? existingTrip.startDate,
    endDate: safeDays[safeDays.length - 1]?.date ?? existingTrip.endDate,
    days: safeDays,
    extras: nextExtras,
    // Keep shoppingState intact for Delta-Safe protection!
    shoppingState: { ...existingTrip.shoppingState },
    updatedAt: now,
  };
}

export interface GenerateMenuPlanParams {
  text: string;
  apiKey: string;
  catalog: CatalogItem[];
  existingTrip: Trip;
  mode: AiPlanApplyMode;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Calls Gemini (`gemini-3.5-flash-lite`) via native fetch with strict responseSchema
 * and NO sampling parameters (no temperature/topP/topK/penalties).
 */
export async function generateMenuPlanFromText({
  text,
  apiKey,
  catalog,
  existingTrip,
  mode,
  fetchFn = fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
}: GenerateMenuPlanParams): Promise<MappedAiPlan> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new AiPlannerError('missing_key', 'Configura tu clave gratuita de Gemini en Ajustes.');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AiPlannerError('offline', 'Sin conexión a internet. Conéctate para planear con texto.');
  }

  const catalogNames = catalog.map((c) => c.name).join(', ');
  const systemInstruction = [
    `Eres un planificador de compras e ingredientes para casa de campo en español de Perú.`,
    `Comensales por defecto del viaje: ${existingTrip.defaultDiners} personas.`,
    `Usa preferentemente nombres exactos del catálogo cuando aplique: ${catalogNames}.`,
    `Solo devuelve títulos cortos de comidas e ingredientes con cantidades realistas; PROHIBIDO incluir recetas, pasos de preparación, tiempos de cocción, precios o calorías.`,
  ].join(' ');

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(
      `${GEMINI_BASE_URL}/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        // Strictly omit temperature, topP, topK, frequencyPenalty, presencePenalty
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: text.trim() }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: MENU_PLAN_RESPONSE_SCHEMA,
          },
        }),
        signal: controller.signal,
      }
    );

    if (response.status === 401 || response.status === 403) {
      throw new AiPlannerError(
        'invalid_key',
        'Tu clave de Gemini no es válida o fue revocada. Revísala en Ajustes.'
      );
    }
    if (response.status === 429) {
      throw new AiPlannerError(
        'rate_limited',
        'Demasiadas solicitudes a Gemini (429). Espera unos segundos e intenta de nuevo.'
      );
    }
    if (!response.ok) {
      throw new AiPlannerError(
        'error',
        `Gemini respondió con error HTTP ${response.status}.`
      );
    }

    const envelope = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = envelope.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new AiPlannerError('invalid_json', 'Gemini devolvió una respuesta vacía.');
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new AiPlannerError('invalid_json', 'No se pudo interpretar la respuesta JSON de Gemini.');
    }

    const validated = validateRawAiPlan(parsedJson);
    return mapAiPlanToTripDelta(validated, existingTrip, catalog, mode);
  } catch (err) {
    if (err instanceof AiPlannerError) {
      throw err;
    }
    if (
      (err instanceof Error || err instanceof DOMException) &&
      err.name === 'AbortError'
    ) {
      throw new AiPlannerError(
        'timeout',
        'Gemini tardó demasiado (>20 s). Intenta de nuevo con un texto más breve.'
      );
    }
    throw new AiPlannerError('error', 'No se pudo completar la planificación con Gemini.');
  } finally {
    globalThis.clearTimeout(timer);
  }
}
