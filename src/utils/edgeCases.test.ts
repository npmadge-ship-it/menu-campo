import { describe, expect, it } from 'vitest';
import {
  LEGACY_SEED_TRIP_ID,
  SEED_CATALOG,
  SEED_TRIP_6D_ID,
  createInitialAppData,
} from '../data/seedData';
import {
  normalizeAppData,
  parseStoredAppData,
} from '../services/storageAdapter';
import { parseMultilineIngredients } from './ingredientParser';
import { aggregateShoppingList } from './shoppingAggregator';
import { duplicateTrip, markHouseBasicPurchased } from './tripUtils';

describe('V2 Ultra-Audit Edge Cases & 6-Day Menu Consolidation', () => {
  it('consolida exactamente el viaje "Semana en el campo — 6 días" sin duplicados y con todos los ingredientId vinculados', () => {
    const data = createInitialAppData();
    const trip = data.trips[0];

    expect(trip.name).toBe('Semana en el campo — 6 días');
    expect(trip.defaultDiners).toBe(2);
    expect(trip.days).toHaveLength(6);

    // Every single ingredient across all 6 days and extras must reference a valid SEED_CATALOG id
    const catalogIds = new Set(SEED_CATALOG.map((c) => c.id));
    expect(catalogIds.has('cat-chimichurri')).toBe(true);
    expect(catalogIds.has('cat-palitos-brocheta')).toBe(true);
    expect(catalogIds.has('cat-carbon')).toBe(true);

    for (const day of trip.days) {
      for (const ing of [...day.almuerzo.ingredients, ...day.cena.ingredients]) {
        expect(ing.ingredientId).toBeDefined();
        expect(catalogIds.has(ing.ingredientId!)).toBe(true);
      }
    }
    for (const extra of trip.extras) {
      expect(extra.ingredientId).toBeDefined();
      expect(catalogIds.has(extra.ingredientId!)).toBe(true);
    }

    const list = aggregateShoppingList(trip, data.basics, data.catalog);
    expect(list).toHaveLength(30);
    const byId = new Map(list.map((i) => [i.ingredientId, i]));

    expect(byId.get('cat-pechuga-pollo')?.displayQuantity).toBe('1.6 kg');
    expect(byId.get('cat-carne-molida')?.displayQuantity).toBe('670 g');
    expect(byId.get('cat-tocino')?.displayQuantity).toBe('250 g');
    expect(byId.get('cat-queso-edam')?.displayQuantity).toBe('350 g');
    expect(byId.get('cat-papa-blanca')?.displayQuantity).toBe('900 g');
    expect(byId.get('cat-tomate')?.displayQuantity).toBe('6 und');
    expect(byId.get('cat-cebolla-roja')?.displayQuantity).toBe('5 und');
    expect(byId.get('cat-limon')?.displayQuantity).toBe('12 und');
    expect(byId.get('cat-palta')?.displayQuantity).toBe('4 und');
    expect(byId.get('cat-huevos')?.displayQuantity).toBe('4 und');
    expect(byId.get('cat-pimiento')?.displayQuantity).toBe('2 und');
    expect(byId.get('cat-frejol-canario')?.displayQuantity).toBe('350 g');
    expect(byId.get('cat-arroz')?.displayQuantity).toBe('500 g');
    expect(byId.get('cat-salsa-tomate')?.displayQuantity).toBe('2 paq');
    expect(byId.get('cat-aji-limo')?.displayQuantity).toBe('4 und');

    // Catalog additions & non-duplication
    expect(byId.get('cat-chimichurri')?.displayQuantity).toBe('1 botella');
    expect(byId.get('cat-chimichurri')?.category).toBe('Abarrotes y granos');
    expect(byId.get('cat-palitos-brocheta')?.displayQuantity).toBe('1 paq');
    expect(byId.get('cat-palitos-brocheta')?.category).toBe('Básicos de casa / Parrilla');
    expect(byId.get('cat-carbon')?.displayQuantity).toBe('1 paq');
    expect(byId.get('cat-carbon')?.category).toBe('Básicos de casa / Parrilla');
    expect(list.filter((i) => i.name.toLowerCase().includes('carbón'))).toHaveLength(1);

    // Distinct hot dog vs hamburger buns
    expect(byId.get('cat-pan-hot-dog')?.displayQuantity).toBe('1 paq');
    expect(byId.get('cat-pan-hamburguesa')?.displayQuantity).toBe('1 paq');

    // Anti-misleading-notes rule: multi-day items hide partial cooking notes on main row
    // but keep every source note inside `sources`; single-source items keep their note.
    const pollo = byId.get('cat-pechuga-pollo')!;
    expect(pollo.note).toBe('');
    expect(pollo.sources.some((s) => s.note?.includes('400 g brochetas'))).toBe(true);

    const palta = byId.get('cat-palta')!;
    expect(palta.note).toBe('');
    expect(palta.sources.some((s) => s.note === 'madura')).toBe(true);

    const lechuga = byId.get('cat-lechuga')!;
    expect(lechuga.note).toBe('para la semana');
  });

  it('migra esquema V1 con "Finde en el campo" agregando "Semana en el campo — 6 días" como activo sin borrar viajes personalizados', () => {
    const base = createInitialAppData();
    const legacyTrip = {
      id: LEGACY_SEED_TRIP_ID,
      name: 'Finde en el campo',
      startDate: '2026-12-18',
      endDate: '2026-12-20',
      defaultDiners: 2,
      days: [],
      extras: [],
      shoppingState: {},
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
    };
    const customUserTrip = {
      id: 'trip-custom-user',
      name: 'Año Nuevo en Asia',
      startDate: '2026-12-30',
      endDate: '2027-01-02',
      defaultDiners: 4,
      days: [],
      extras: [],
      quickItems: [],
      shoppingState: {},
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
    };

    // Simulate V1 cache missing aisleOrder, quickItems, and newly added catalog items
    const v1Catalog = base.catalog.filter(
      (c) =>
        c.id !== 'cat-chimichurri' &&
        c.id !== 'cat-palitos-brocheta' &&
        c.id !== 'cat-carbon'
    );
    const v1Basics = base.basics.map((b) =>
      b.id === 'bas-carbon' ? { ...b, needed: true } : b
    );

    const migrated = normalizeAppData({
      version: 1,
      activeTripId: LEGACY_SEED_TRIP_ID,
      trips: [legacyTrip, customUserTrip],
      catalog: v1Catalog,
      basics: v1Basics,
      combos: base.combos,
      updatedAt: '2026-12-13T00:00:00.000Z',
    });

    expect(migrated.activeTripId).toBe(SEED_TRIP_6D_ID);
    expect(migrated.trips.map((t) => t.name)).toEqual([
      'Semana en el campo — 6 días',
      'Finde en el campo',
      'Año Nuevo en Asia',
    ]);
    // Missing quickItems on legacy trip repaired cleanly
    expect(Array.isArray(migrated.trips[1].quickItems)).toBe(true);
    // Missing catalog items merged cleanly
    expect(migrated.catalog.some((c) => c.id === 'cat-chimichurri')).toBe(true);
    expect(migrated.catalog.some((c) => c.id === 'cat-palitos-brocheta')).toBe(true);
    expect(migrated.catalog.some((c) => c.id === 'cat-carbon')).toBe(true);
    // Legacy bas-carbon turned off to prevent duplicate Carbón in Compras
    expect(migrated.basics.find((b) => b.id === 'bas-carbon')?.needed).toBe(false);
  });

  it('se recupera ante JSON corrupto o trips vacíos sin crashear', () => {
    const fromCorrupt = parseStoredAppData('{corrupt json!!!');
    expect(fromCorrupt.trips.length).toBeGreaterThan(0);
    expect(fromCorrupt.trips[0].name).toBe('Semana en el campo — 6 días');
    expect(fromCorrupt.catalog.length).toBeGreaterThan(90);

    const fromEmptyTrips = parseStoredAppData(
      JSON.stringify({
        version: 1,
        activeTripId: 'missing',
        trips: [],
        catalog: [],
        basics: [],
        combos: [],
      })
    );
    expect(fromEmptyTrips.trips.length).toBe(1);
    expect(fromEmptyTrips.activeTripId).toBe(fromEmptyTrips.trips[0].id);
  });

  it('duplicar viaje clona comidas y extras con IDs nuevos pero resetea todos los tachados a pendiente', () => {
    const data = createInitialAppData();
    const source = data.trips[0];
    const itemsBefore = aggregateShoppingList(source, data.basics, data.catalog);

    source.shoppingState[itemsBefore[0].key] = {
      checked: true,
      checkedQuantitySnapshot: itemsBefore[0].quantitySignature,
      checkedBy: 'Nicolás',
    };
    source.shoppingState[itemsBefore[1].key] = {
      checked: true,
      checkedQuantitySnapshot: itemsBefore[1].quantitySignature,
      checkedBy: 'Carmina',
    };

    const cloned = duplicateTrip(source);

    expect(cloned.id).not.toBe(source.id);
    expect(cloned.days.length).toBe(source.days.length);
    expect(cloned.extras.length).toBe(source.extras.length);
    expect(cloned.days[0].almuerzo.ingredients.length).toBe(
      source.days[0].almuerzo.ingredients.length
    );
    expect(cloned.shoppingState).toEqual({});

    const itemsAfterClone = aggregateShoppingList(cloned, [], data.catalog);
    expect(itemsAfterClone.length).toBeGreaterThan(0);
    expect(itemsAfterClone.every((item) => item.checked === false)).toBe(true);
  });

  it('básico de casa: activar "Falta → Comprar" inyecta a Compras y tacharlo lo devuelve a "OK"', () => {
    const data = createInitialAppData();
    const trip = data.trips[0];

    data.basics = data.basics.map((b) => ({
      ...b,
      needed: b.id === 'bas-sal',
    }));

    const listBefore = aggregateShoppingList(trip, data.basics, data.catalog);
    const salItem = listBefore.find((i) => i.basicId === 'bas-sal');
    expect(salItem).toBeDefined();
    expect(salItem?.category).toBe('Básicos de casa / Parrilla');

    const nextData = markHouseBasicPurchased(data, trip, 'bas-sal');
    const salBasicAfter = nextData.basics.find((b) => b.id === 'bas-sal');
    expect(salBasicAfter?.needed).toBe(false);

    const listAfter = aggregateShoppingList(
      nextData.trips[0],
      nextData.basics,
      nextData.catalog
    );
    expect(listAfter.find((i) => i.basicId === 'bas-sal')).toBeUndefined();
  });

  it('parser de WhatsApp maneja viñetas, números, líneas vacías y emojis sin crashear', () => {
    const data = createInitialAppData();
    const messyWhatsApp = `

🛒 *Compras — Semana*

🥑 3 paltas (maduras)
- 🍗 400g pollo
1. 🍋 6 limones
• 🧊 hielo

   
* 2 paq fideos
🎉
    `;

    const parsed = parseMultilineIngredients(messyWhatsApp, data.catalog);
    expect(parsed).toHaveLength(5);

    expect(parsed[0].ingredientId).toBe('cat-palta');
    expect(parsed[0].quantity).toBe(3);
    expect(parsed[0].note).toBe('maduras');

    expect(parsed[1].ingredientId).toBe('cat-pechuga-pollo');
    expect(parsed[1].quantity).toBe(400);
    expect(parsed[1].unit).toBe('g');

    expect(parsed[2].ingredientId).toBe('cat-limon');
    expect(parsed[2].quantity).toBe(6);

    expect(parsed[3].ingredientId).toBe('cat-bolsa-hielo');
    expect(parsed[4].ingredientId).toBe('cat-fideos-largos');
  });
});
