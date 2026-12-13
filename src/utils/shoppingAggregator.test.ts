import { describe, expect, it } from 'vitest';
import type { HouseBasic, Trip } from '../types';
import {
  aggregateShoppingList,
  formatShoppingListForWhatsApp,
} from './shoppingAggregator';

function makeBaseTrip(): Trip {
  return {
    id: 'trip-test',
    name: 'Test Finde',
    startDate: '2026-12-18',
    endDate: '2026-12-19',
    defaultDiners: 2,
    days: [
      {
        date: '2026-12-18',
        almuerzo: {
          id: 'm1',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: '',
          ingredients: [],
        },
        cena: {
          id: 'm2',
          type: 'cena',
          enabled: true,
          diners: 2,
          tag: '',
          ingredients: [],
        },
      },
      {
        date: '2026-12-19',
        almuerzo: {
          id: 'm3',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: '',
          ingredients: [],
        },
        cena: {
          id: 'm4',
          type: 'cena',
          enabled: false,
          diners: 2,
          tag: '',
          ingredients: [
            {
              id: 'ignored-1',
              name: 'Ingrediente de turno apagado',
              category: 'Otros',
              quantity: 5,
              unit: 'und',
              assignee: 'Sin asignar',
            },
          ],
        },
      },
    ],
    extras: [],
    quickItems: [],
    shoppingState: {},
    createdAt: '2026-12-13T00:00:00.000Z',
    updatedAt: '2026-12-13T00:00:00.000Z',
  };
}

describe('shoppingAggregator', () => {
  it('(a) suma g y kg con conversión métrica automática: 400 g + 700 g = 1.1 kg', () => {
    const trip = makeBaseTrip();
    trip.days[0].almuerzo.ingredients.push({
      id: 'i1',
      ingredientId: 'cat-pechuga-pollo',
      name: 'Pechuga de pollo',
      category: 'Carnes y aves',
      quantity: 400,
      unit: 'g',
      assignee: 'Nicolás',
    });
    trip.days[1].almuerzo.ingredients.push({
      id: 'i2',
      ingredientId: 'cat-pechuga-pollo',
      name: 'Pechuga de pollo',
      category: 'Carnes y aves',
      quantity: 700,
      unit: 'g',
      assignee: 'Nicolás',
    });
    // Also check ml + L conversion: 500 ml + 0.75 L = 1.25 L
    trip.extras.push(
      {
        id: 'v1',
        name: 'Crema de leche',
        category: 'Lácteos y huevos',
        quantity: 500,
        unit: 'ml',
        assignee: 'Carmina',
      },
      {
        id: 'v2',
        name: 'Crema de leche',
        category: 'Lácteos y huevos',
        quantity: 0.75,
        unit: 'L',
        assignee: 'Carmina',
      }
    );

    const list = aggregateShoppingList(trip, []);
    const pollo = list.find((i) => i.ingredientId === 'cat-pechuga-pollo');
    const crema = list.find((i) => i.name === 'Crema de leche');

    expect(pollo).toBeDefined();
    expect(pollo?.displayQuantity).toBe('1.1 kg');
    expect(pollo?.sources).toHaveLength(2);
    expect(crema?.displayQuantity).toBe('1.25 L');
    // Disabled slot ingredient must not appear
    expect(list.find((i) => i.name === 'Ingrediente de turno apagado')).toBeUndefined();
  });

  it('(b) normaliza mayúsculas, tildes y espacios extra ("Pollo" + "pollo", "Ají amarillo" + "aji  amarillo")', () => {
    const trip = makeBaseTrip();
    trip.days[0].almuerzo.ingredients.push(
      {
        id: 'n1',
        name: 'Pollo',
        category: 'Carnes y aves',
        quantity: 300,
        unit: 'g',
        assignee: 'Sin asignar',
      },
      {
        id: 'n2',
        name: '  póllo ',
        category: 'Carnes y aves',
        quantity: 200,
        unit: 'g',
        assignee: 'Sin asignar',
      },
      {
        id: 'n3',
        name: 'Ají amarillo',
        category: 'Verduras y frutas',
        quantity: 2,
        unit: 'und',
        assignee: 'Carmina',
      },
      {
        id: 'n4',
        name: 'aji   AMARILLO',
        category: 'Verduras y frutas',
        quantity: 3,
        unit: 'und',
        assignee: 'Carmina',
      }
    );

    const list = aggregateShoppingList(trip, []);
    expect(list).toHaveLength(2);

    const pollo = list.find((i) => i.name.toLowerCase() === 'pollo');
    const aji = list.find((i) => i.name === 'Ají amarillo');

    expect(pollo?.displayQuantity).toBe('500 g');
    expect(aji?.displayQuantity).toBe('5 und');
  });

  it('(c) agrupa mezcla de unidades o ítems sin cantidad mostrando "2 und + extra"', () => {
    const trip = makeBaseTrip();
    trip.days[0].almuerzo.ingredients.push({
      id: 'm1',
      name: 'Palta',
      category: 'Verduras y frutas',
      quantity: 2,
      unit: 'und',
      assignee: 'Carmina',
    });
    trip.extras.push({
      id: 'm2',
      name: 'palta',
      category: 'Verduras y frutas',
      assignee: 'Carmina',
    });

    const list = aggregateShoppingList(trip, []);
    expect(list).toHaveLength(1);
    expect(list[0].displayQuantity).toBe('2 und + extra');
  });

  it('(d) aplica protección Delta-Safe: destacha y marca "Actualizado" si se agrega más cantidad tras tachar', () => {
    const trip = makeBaseTrip();
    trip.days[0].almuerzo.ingredients.push({
      id: 'd1',
      ingredientId: 'cat-papa-amarilla',
      name: 'Papa amarilla',
      category: 'Verduras y frutas',
      quantity: 500,
      unit: 'g',
      assignee: 'Carmina',
    });

    // Step 1: initial list -> user checks off Papa amarilla at 500 g
    const initial = aggregateShoppingList(trip, []);
    const papaInitial = initial[0];
    expect(papaInitial.displayQuantity).toBe('500 g');
    expect(papaInitial.checked).toBe(false);

    trip.shoppingState[papaInitial.key] = {
      checked: true,
      checkedQuantitySnapshot: papaInitial.quantitySignature,
      checkedBy: 'Carmina',
    };

    // Confirm it stays checked while quantity is unchanged
    const checkedList = aggregateShoppingList(trip, []);
    expect(checkedList[0].checked).toBe(true);
    expect(checkedList[0].isUpdated).toBe(false);

    // Step 2: someone adds 600 g more Papa amarilla on another day -> total 1.1 kg
    trip.days[1].almuerzo.ingredients.push({
      id: 'd2',
      ingredientId: 'cat-papa-amarilla',
      name: 'Papa amarilla',
      category: 'Verduras y frutas',
      quantity: 600,
      unit: 'g',
      assignee: 'Carmina',
    });

    const afterDelta = aggregateShoppingList(trip, []);
    expect(afterDelta[0].displayQuantity).toBe('1.1 kg');
    expect(afterDelta[0].checked).toBe(false);
    expect(afterDelta[0].isUpdated).toBe(true);
  });

  it('(e) inyecta un Básico de la casa marcado como "Falta" y lo limpia al volver a "OK"', () => {
    const trip = makeBaseTrip();
    const basics: HouseBasic[] = [
      { id: 'bas-carbon', name: 'Carbón', needed: true, defaultQuantity: 1, defaultUnit: 'paq' },
      { id: 'bas-sal', name: 'Sal', needed: false },
    ];

    const withNeeded = aggregateShoppingList(trip, basics);
    expect(withNeeded).toHaveLength(1);
    expect(withNeeded[0].name).toBe('Carbón');
    expect(withNeeded[0].category).toBe('Básicos de casa / Parrilla');
    expect(withNeeded[0].basicId).toBe('bas-carbon');

    // Mark as OK / En casa after purchasing in Compras
    basics[0].needed = false;
    const afterCleanup = aggregateShoppingList(trip, basics);
    expect(afterCleanup).toHaveLength(0);
  });

  it('formatea texto limpio para WhatsApp agrupado por categoría excluyendo comprados', () => {
    const trip = makeBaseTrip();
    trip.extras.push(
      {
        id: 'w1',
        name: 'Bolsa de hielo',
        category: 'Bebidas y hielo',
        quantity: 2,
        unit: 'paq',
        assignee: 'Nicolás',
      },
      {
        id: 'w2',
        name: 'Palta',
        category: 'Verduras y frutas',
        quantity: 3,
        unit: 'und',
        assignee: 'Carmina',
        note: 'maduras',
      }
    );

    const items = aggregateShoppingList(trip, []);
    const text = formatShoppingListForWhatsApp(trip.name, items);
    expect(text).toContain('*Verduras y frutas*');
    expect(text).toContain('• Palta (3 und) [Carmina] — maduras');
    expect(text).toContain('*Bebidas y hielo*');
    expect(text).toContain('• Bolsa de hielo (2 paq) [Nicolás]');
  });

  it('respeta el orden personalizado de pasillos (aisleOrder) en Compras y en el texto de WhatsApp', () => {
    const trip = makeBaseTrip();
    trip.extras.push(
      {
        id: 'o1',
        name: 'Bife ancho',
        category: 'Carnes y aves',
        quantity: 500,
        unit: 'g',
        assignee: 'Nicolás',
      },
      {
        id: 'o2',
        name: 'Bolsa de hielo',
        category: 'Bebidas y hielo',
        quantity: 2,
        unit: 'paq',
        assignee: 'Nicolás',
      },
      {
        id: 'o3',
        name: 'Palta',
        category: 'Verduras y frutas',
        quantity: 3,
        unit: 'und',
        assignee: 'Carmina',
      }
    );

    const customOrder: Array<import('../types').CategoryId> = [
      'Bebidas y hielo',
      'Verduras y frutas',
      'Carnes y aves',
    ];

    const sorted = aggregateShoppingList(trip, [], [], customOrder);
    expect(sorted.map((i) => i.category)).toEqual([
      'Bebidas y hielo',
      'Verduras y frutas',
      'Carnes y aves',
    ]);

    const whatsapp = formatShoppingListForWhatsApp(trip.name, sorted, customOrder);
    const idxBebidas = whatsapp.indexOf('*Bebidas y hielo*');
    const idxVerduras = whatsapp.indexOf('*Verduras y frutas*');
    const idxCarnes = whatsapp.indexOf('*Carnes y aves*');

    expect(idxBebidas).toBeGreaterThan(-1);
    expect(idxVerduras).toBeGreaterThan(idxBebidas);
    expect(idxCarnes).toBeGreaterThan(idxVerduras);
  });
});
