import Fuse from 'fuse.js';
import type { CatalogItem } from '../types';
import { normalizeText } from './textUtils';

const STOP_WORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'con', 'sin', 'y']);

/**
 * Lightweight Spanish singularizer for food nouns (e.g. "cebollas" -> "cebolla", "limones" -> "limon").
 */
export function singularizeWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ces') && word.length > 4) {
    return `${word.slice(0, -3)}z`;
  }
  if (word.endsWith('ones') && word.length > 5) {
    return word.slice(0, -2);
  }
  if (
    word.endsWith('es') &&
    word.length > 4 &&
    !word.endsWith('tes') &&
    !word.endsWith('nes')
  ) {
    const stem = word.slice(0, -2);
    if (/[lrndzj]$/.test(stem)) {
      return stem;
    }
  }
  if (word.endsWith('s') && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  return word;
}

export function normalizeForSearch(value: string): string {
  return normalizeText(value).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function singularizePhrase(value: string): string {
  const norm = normalizeForSearch(value);
  if (!norm) return '';
  return norm
    .split(/[\s/,-]+/)
    .filter(Boolean)
    .map(singularizeWord)
    .join(' ');
}

/**
 * Peruvian Spanish phonetic normalization for common typos (yeísmo ll->y, seseo z/ce/ci->s, b/v, silent h).
 * Example: "cebolla" -> "seboya", "pollo" -> "poyo".
 */
export function toSpanishPhonetic(value: string): string {
  const norm = singularizePhrase(value);
  if (!norm) return '';
  return norm
    .replace(/ll/g, 'y')
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/c(?=[ei])/g, 's')
    .replace(/z/g, 's')
    .replace(/v/g, 'b')
    .replace(/\bh/g, '')
    .replace(/([a-z])\1+/g, '$1');
}

function extractSearchTokens(value: string): string[] {
  const norm = normalizeForSearch(value);
  if (!norm) return [];
  const raw = norm
    .split(/[\s/,-]+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  const set = new Set<string>();
  for (const token of raw) {
    set.add(token);
    set.add(singularizeWord(token));
    set.add(toSpanishPhonetic(token));
  }
  return [...set];
}

interface IndexedItem<T> {
  item: T;
  normalized: string;
  singular: string;
  phonetic: string;
  tokens: string[];
}

export interface FuzzyMatchResult<T> {
  item: T;
  score: number;
}

/**
 * Accent-insensitive, typo-tolerant fuzzy filter using fuse.js + Spanish phonetic normalization.
 */
export function fuzzySearchItems<T>(
  items: T[],
  query: string,
  getText: (item: T) => string,
  limit = 10
): FuzzyMatchResult<T>[] {
  const normalizedQuery = normalizeForSearch(query);
  if (!normalizedQuery) {
    return items.slice(0, limit).map((item) => ({ item, score: 0 }));
  }

  const singularQuery = singularizePhrase(normalizedQuery);
  const phoneticQuery = toSpanishPhonetic(normalizedQuery);
  const queryWords = normalizedQuery.split(/\s+/).filter(Boolean);
  const isSingleWordQuery = queryWords.length === 1;

  const indexed: IndexedItem<T>[] = items.map((item) => {
    const text = getText(item);
    return {
      item,
      normalized: normalizeForSearch(text),
      singular: singularizePhrase(text),
      phonetic: toSpanishPhonetic(text),
      tokens: extractSearchTokens(text),
    };
  });

  // 1. Direct exact / startsWith / token hits rank highest
  const merged = new Map<T, number>();
  const recordScore = (item: T, score: number) => {
    const prev = merged.get(item);
    if (prev === undefined || score < prev) {
      merged.set(item, score);
    }
  };

  for (const entry of indexed) {
    if (
      entry.normalized === normalizedQuery ||
      entry.singular === singularQuery ||
      entry.phonetic === phoneticQuery
    ) {
      recordScore(entry.item, 0);
    } else if (
      entry.normalized.startsWith(normalizedQuery) ||
      entry.singular.startsWith(singularQuery) ||
      entry.phonetic.startsWith(phoneticQuery)
    ) {
      recordScore(entry.item, 0.04);
    } else if (
      entry.tokens.includes(normalizedQuery) ||
      entry.tokens.includes(singularQuery) ||
      entry.tokens.includes(phoneticQuery)
    ) {
      recordScore(entry.item, 0.1);
    } else if (
      normalizedQuery.length >= 3 &&
      (entry.normalized.includes(normalizedQuery) ||
        entry.singular.includes(singularQuery) ||
        entry.phonetic.includes(phoneticQuery))
    ) {
      recordScore(entry.item, 0.16);
    }
  }

  // 2. Fuse.js phrase search (single-key searches avoid multi-key score dilution)
  const phraseFuse = new Fuse(indexed, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.4,
    fieldNormWeight: 0.25,
    minMatchCharLength: 2,
    keys: ['phonetic'],
  });

  for (const hit of phraseFuse.search(phoneticQuery)) {
    recordScore(hit.item.item, hit.score ?? 1);
  }

  // 3. Fuse.js token search for single-word typos (e.g., "plyo" -> "poyo", "ceboya" -> "seboya")
  if (isSingleWordQuery && phoneticQuery.length >= 3) {
    const tokenFuse = new Fuse(indexed, {
      includeScore: true,
      ignoreLocation: true,
      threshold: 0.38,
      fieldNormWeight: 0.25,
      minMatchCharLength: 2,
      keys: ['tokens'],
    });

    const firstChar = phoneticQuery[0];
    for (const hit of tokenFuse.search(phoneticQuery)) {
      let score = hit.score ?? 1;
      // Prefer tokens starting with the same initial letter ("plyo" -> "poyo" over "sapayo")
      const hasMatchingInitial = hit.item.tokens.some(
        (tok) => tok.startsWith(firstChar) && Math.abs(tok.length - phoneticQuery.length) <= 2
      );
      if (hasMatchingInitial) {
        score = Math.max(0.18, score - 0.06);
      } else {
        score += 0.08;
      }
      recordScore(hit.item.item, score);
    }
  }

  // Prefer earlier catalog order on close ties (e.g. "pollo" -> "Pechuga de pollo")
  const orderMap = new Map(items.map((item, index) => [item, index]));

  return [...merged.entries()]
    .map(([item, score]) => ({ item, score }))
    .sort((a, b) => {
      if (Math.abs(a.score - b.score) > 0.02) {
        return a.score - b.score;
      }
      return (orderMap.get(a.item) ?? 0) - (orderMap.get(b.item) ?? 0);
    })
    .slice(0, limit);
}

/**
 * Convenience fuzzy search specifically over the ingredient catalog.
 */
export function searchCatalog(
  catalog: CatalogItem[],
  query: string,
  limit = 8
): CatalogItem[] {
  return fuzzySearchItems(catalog, query, (item) => item.name, limit).map(
    (res) => res.item
  );
}

/**
 * Returns the best high-confidence catalog match for auto-linking parsed entries.
 * Returns null if the query doesn't closely match any catalog item so new custom items stay custom.
 */
export function matchCatalogItemHighConfidence(
  rawName: string,
  catalog: CatalogItem[]
): { item: CatalogItem; score: number } | null {
  const norm = normalizeForSearch(rawName);
  if (!norm || norm.length < 2) return null;

  const hits = fuzzySearchItems(catalog, norm, (item) => item.name, 3);
  if (hits.length === 0) return null;

  const best = hits[0];
  if (best.score <= 0.34) {
    return best;
  }

  return null;
}
