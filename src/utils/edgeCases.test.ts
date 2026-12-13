import { describe, expect, it } from 'vitest';
import { createInitialAppData } from '../data/seedData';
import {
  normalizeAppData,
  parseStoredAppData,
} from '../services/storageAdapter';
import { parseMultilineIngredients } from './ingredientParser';
import { aggregateShoppingList } from './shoppingAggregator';
import { duplicateTrip, markHouseBasicPurchased } from './tripUtils';

describe('V2 Ultra-Audit Edge Cases', () => {
  it('migra esquema V1 (sin aisleOrder ni quickItems) y se recupera ante JSON corrupto o trips vacíos sin crashear', () => {
    // 1. Corrupt JSON string
    const fromCorrupt = parseStoredAppData('{corrupt json!!!');
    expect(fromCorrupt.trips.length).toBeGreaterThan(0);
    expect(fromCorrupt.catalog.length).toBeGreaterThan(80);

    // 2. Empty object / empty trips array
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

    // 3. Valid V1 payload without aisleOrder and missing optional quickItems
    const v1Seed = createInitialAppData();
    const { aisleOrder: _omitted, ...v1Payload } = v1Seed;
    void _omitted;
    const tripWithoutQuickItems = {
      ...v1Payload.trips[0],
      quickItems: undefined,
    };
    const migrated = normalizeAppData({
      ...v1Payload,
      trips: [tripWithoutQuickItems],
    });
    expect(migrated.aisleOrder).toBeUndefined();
    expect(migrated.trips[0].name).toBe('Finde en el campo');
    expect(Array.isArray(migrated.trips[0].quickItems)).toBe(true);
    expect(migrated.trips[0].quickItems).toHaveLength(0);
  });

  it('duplicar viaje clona comidas y extras con IDs nuevos pero resetea todos los tachados a pendiente', () => {
    const data = createInitialAppData();
    const source = data.trips[0];
    const itemsBefore = aggregateShoppingList(source, data.basics, data.catalog);

    // Check off multiple items in source trip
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
    expect(cloned.days[1].almuerzo.ingredients.length).toBe(
      source.days[1].almuerzo.ingredients.length
    );
    expect(cloned.shoppingState).toEqual({});

    const itemsAfterClone = aggregateShoppingList(cloned, [], data.catalog);
    expect(itemsAfterClone.length).toBeGreaterThan(0);
    expect(itemsAfterClone.every((item) => item.checked === false)).toBe(true);
  });

  it('básico de casa: activar "Falta → Comprar" inyecta a Compras y tacharlo lo devuelve a "OK"', () => {
    const data = createInitialAppData();
    const trip = data.trips[0];

    // Turn off all basics first, then enable only Sal
    data.basics = data.basics.map((b) => ({
      ...b,
      needed: b.id === 'bas-sal',
    }));

    const listBefore = aggregateShoppingList(trip, data.basics, data.catalog);
    const salItem = listBefore.find((i) => i.basicId === 'bas-sal');
    expect(salItem).toBeDefined();
    expect(salItem?.category).toBe('Básicos de casa / Parrilla');

    // Check off Sal in Compras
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

🛒 *Compras — Finde*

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
