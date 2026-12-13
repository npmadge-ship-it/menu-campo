import { describe, expect, it } from 'vitest';
import {
  CURRENT_DATA_VERSION,
  PRESET_COMBOS,
  SEED_TRIP_6D_ID,
  YOGURT_GRIEGO_CATALOG_ITEM,
  createInitialAppData,
} from '../data/seedData';
import {
  mergeShoppingStates,
  normalizeAppData,
} from '../services/storageAdapter';
import type { Combo, Trip } from '../types';
import {
  computeTripBudgetSummary,
  formatPriceDelta,
  formatSoles,
  shouldShowPurchaseFormat,
} from './budgetUtils';
import { aggregateShoppingList } from './shoppingAggregator';
import { duplicateTrip } from './tripUtils';

describe('V4 — Budget calculation, In-house zero, Yogurt toggle & Partial Receipt Comparator', () => {
  it('computes exact checkout (S/ 307.70) and prorated (S/ 275.40) totals across the 30 seeded items', () => {
    const data = createInitialAppData();
    const trip = data.trips[0];

    expect(data.version).toBe(CURRENT_DATA_VERSION);
    const items = aggregateShoppingList(trip, data.basics, data.catalog, data.aisleOrder);
    expect(items).toHaveLength(30);

    const summary = computeTripBudgetSummary(
      items,
      trip.days.length,
      trip.defaultDiners,
      data.aisleOrder
    );

    expect(summary.estimatedCheckoutTotal).toBe(307.7);
    expect(summary.estimatedProratedTotal).toBe(275.4);
    expect(summary.pricedCount).toBe(0);
    expect(summary.inHouseCount).toBe(0);
    expect(formatSoles(summary.estimatedCheckoutTotal)).toBe('S/ 307.70');
    expect(formatSoles(summary.estimatedProratedTotal)).toBe('S/ 275.40');

    // Purchase format helper hides duplicates and keeps informative supermarket formats
    expect(shouldShowPurchaseFormat('2 und', '2 und')).toBe(false);
    expect(shouldShowPurchaseFormat('350 g', '1 bolsa 500 g')).toBe(true);
    expect(shouldShowPurchaseFormat('670 g', '700 g (carnicería/granel)')).toBe(true);
  });

  it('updates totals dynamically when Chimichurri is in-house (S/ 295.70) and Yogurt Griego is enabled (S/ 313.20)', () => {
    const data = createInitialAppData();
    const baseTrip = data.trips[0];

    // Case 1: Chimichurri already in house (S/ 0)
    const chimiInHouseTrip: Trip = {
      ...baseTrip,
      shoppingState: {
        'id:cat-chimichurri': {
          checked: true,
          inHouseZero: true,
          updatedAt: '2026-12-13T12:00:00.000Z',
        },
      },
    };
    const itemsChimi = aggregateShoppingList(chimiInHouseTrip, data.basics, data.catalog);
    const summaryChimi = computeTripBudgetSummary(itemsChimi, 6, 2);
    expect(summaryChimi.inHouseCount).toBe(1);
    expect(summaryChimi.estimatedCheckoutTotal).toBe(295.7);
    expect(summaryChimi.estimatedProratedTotal).toBe(269.4);

    // Case 2: Base + optional Yogurt griego natural chico (+S/ 5.50)
    const yogurtTrip: Trip = {
      ...baseTrip,
      extras: [
        ...baseTrip.extras,
        {
          id: 'ext-opt-yogurt-griego',
          ingredientId: 'cat-yogurt-griego',
          name: YOGURT_GRIEGO_CATALOG_ITEM.name,
          category: YOGURT_GRIEGO_CATALOG_ITEM.category,
          quantity: 1,
          unit: 'und',
          assignee: 'Sin asignar',
        },
      ],
    };
    const itemsYogurt = aggregateShoppingList(yogurtTrip, data.basics, data.catalog);
    expect(itemsYogurt).toHaveLength(31);
    const summaryYogurt = computeTripBudgetSummary(itemsYogurt, 6, 2);
    expect(summaryYogurt.estimatedCheckoutTotal).toBe(313.2);
  });

  it('compares partial receipt prices apples-to-apples and projects remaining trip total', () => {
    const data = createInitialAppData();
    const trip: Trip = {
      ...data.trips[0],
      shoppingState: {
        // Est: 40.00 -> Real: 37.50 (-2.50)
        'id:cat-pechuga-pollo': { checked: true, actualPrice: 37.5 },
        // Est: 25.20 -> Real: 26.00 (+0.80)
        'id:cat-carne-molida': { checked: true, actualPrice: 26.0 },
        // Est: 16.00 -> Real: 15.00 (-1.00)
        'id:cat-carbon': { checked: true, actualPrice: 15.0 },
      },
    };

    const items = aggregateShoppingList(trip, data.basics, data.catalog);
    const summary = computeTripBudgetSummary(items, 6, 2);

    expect(summary.pricedCount).toBe(3);
    expect(summary.actualTotal).toBe(78.5);
    expect(summary.comparedEstimatedTotal).toBe(81.2);
    // Remaining est (307.70 - 81.20 = 226.50) + actual (78.50) = 305.00
    expect(summary.projectedCheckoutTotal).toBe(305.0);

    const delta = formatPriceDelta(summary.actualTotal, summary.comparedEstimatedTotal);
    expect(delta.tone).toBe('saving');
    expect(delta.diff).toBe(-2.7);
    expect(delta.label).toBe('-S/ 2.70 ahorro');
  });
});

describe('V4 — Seed Menu Content, Non-destructive V3 -> V4 Migration, Duplication & Offline Sync', () => {
  it('includes D2/D4 swap, homemade burgers recipe with science bullets, prepTasks, and all 9 preset recipes', () => {
    const data = createInitialAppData();
    const trip = data.trips[0];

    expect(trip.generalNotes?.length).toBeGreaterThan(0);
    expect(trip.inHouseNotes).toContain('aluminio');

    // D2 should be Fideos + Melt; D4 should be Frejoles + Tacu tacu
    expect(trip.days[1].almuerzo.tag).toContain('Fideos');
    expect(trip.days[1].cena.tag).toContain('Melt');
    expect(trip.days[3].almuerzo.tag).toContain('Frejoles');
    expect(trip.days[3].cena.tag).toContain('Tacu tacu');

    // Prep tasks present on every day
    for (const day of trip.days) {
      expect(day.prepTasks?.length).toBeGreaterThan(0);
      expect(day.almuerzo.recipe?.steps.length).toBeGreaterThan(0);
      expect(day.cena.recipe?.steps.length).toBeGreaterThan(0);
    }

    // D5 Lunch burger science tips preserved intact
    const d5Lunch = trip.days[4].almuerzo;
    expect(d5Lunch.recipe?.tips?.title).toBe(
      'La ciencia de la hamburguesa casera y cero pegado'
    );
    expect(d5Lunch.recipe?.tips?.bullets).toHaveLength(4);

    // Every preset dish has a recipe
    for (const preset of PRESET_COMBOS) {
      expect(preset.recipe?.steps.length).toBeGreaterThan(0);
    }
  });

  it('migrates V3 cache by upgrading trip-semana-campo-6d & presets while preserving custom trips & custom combos', () => {
    const base = createInitialAppData();
    const oldV3SeedTrip: Trip = {
      ...base.trips[0],
      days: base.trips[0].days.map((d) => ({
        date: d.date,
        almuerzo: { ...d.almuerzo, tag: 'Versión V3 vieja', recipe: undefined },
        cena: { ...d.cena, recipe: undefined },
      })),
      shoppingEstimates: undefined,
    };
    const customUserTrip: Trip = {
      id: 'trip-custom-user-keep',
      name: 'Viaje propio a Paracas',
      startDate: '2027-01-10',
      endDate: '2027-01-12',
      defaultDiners: 4,
      days: [],
      extras: [],
      quickItems: [],
      shoppingState: {},
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
    };
    const customUserCombo: Combo = {
      id: 'combo-custom-ceviche',
      name: 'Ceviche clásico',
      items: [],
    };

    const migrated = normalizeAppData({
      version: 3,
      activeTripId: SEED_TRIP_6D_ID,
      trips: [oldV3SeedTrip, customUserTrip],
      catalog: base.catalog.filter((c) => c.id !== 'cat-yogurt-griego'),
      basics: base.basics.filter((b) => b.id !== 'bas-iniciador'),
      combos: [
        ...base.combos.map((c) => ({ ...c, recipe: undefined })),
        customUserCombo,
      ],
      updatedAt: '2026-12-13T00:00:00.000Z',
    });

    expect(migrated.version).toBe(4);
    expect(migrated.trips).toHaveLength(2);
    // Audited 6-day trip replaced with V4 recipes & estimates
    const upgradedSeed = migrated.trips.find((t) => t.id === SEED_TRIP_6D_ID)!;
    expect(upgradedSeed.days[1].almuerzo.tag).toContain('Fideos');
    expect(upgradedSeed.days[4].almuerzo.recipe?.tips?.bullets).toHaveLength(4);
    expect(upgradedSeed.shoppingEstimates).toBeDefined();

    // Custom trip and custom combo preserved untouched
    expect(
      migrated.trips.find((t) => t.id === 'trip-custom-user-keep')?.name
    ).toBe('Viaje propio a Paracas');
    expect(
      migrated.combos.find((c) => c.id === 'combo-custom-ceviche')?.name
    ).toBe('Ceviche clásico');

    // Missing catalog & basics merged cleanly
    expect(migrated.catalog.some((c) => c.id === 'cat-yogurt-griego')).toBe(true);
    expect(migrated.basics.some((b) => b.id === 'bas-iniciador')).toBe(true);
    // Refreshed preset dish now has recipe
    expect(
      migrated.combos.find((c) => c.id === 'preset-hamburguesas')?.recipe?.tips?.bullets
    ).toHaveLength(4);
  });

  it('duplicateTrip clones recipes & estimates and resets prepTasks done and shoppingState', () => {
    const data = createInitialAppData();
    const source: Trip = {
      ...data.trips[0],
      days: data.trips[0].days.map((d, idx) =>
        idx === 0 && d.prepTasks
          ? {
              ...d,
              prepTasks: d.prepTasks.map((t) => ({ ...t, done: true })),
            }
          : d
      ),
      shoppingState: {
        'id:cat-pechuga-pollo': { checked: true, actualPrice: 39.5 },
      },
    };

    const copy = duplicateTrip(source);
    expect(copy.id).not.toBe(source.id);
    expect(copy.shoppingState).toEqual({});
    expect(copy.shoppingEstimates?.['id:cat-pechuga-pollo']?.checkoutPrice).toBe(40);
    expect(copy.days[0].prepTasks?.every((t) => t.done === false)).toBe(true);
    expect(copy.days[4].almuerzo.recipe?.tips?.bullets).toHaveLength(4);
  });

  it('mergeShoppingStates preserves actualPrice and inHouseZero across offline devices without collisions', () => {
    const localState = {
      'id:cat-pechuga-pollo': {
        checked: true,
        actualPrice: 38.9,
        checkedBy: 'Nicolás' as const,
        updatedAt: '2026-12-13T14:00:00.000Z',
      },
    };
    const remoteState = {
      'id:cat-chimichurri': {
        checked: true,
        inHouseZero: true,
        checkedBy: 'Carmina' as const,
        updatedAt: '2026-12-13T14:01:00.000Z',
      },
    };

    const merged = mergeShoppingStates(localState, remoteState);
    expect(merged['id:cat-pechuga-pollo']?.actualPrice).toBe(38.9);
    expect(merged['id:cat-chimichurri']?.inHouseZero).toBe(true);
    expect(merged['id:cat-chimichurri']?.checkedBy).toBe('Carmina');
  });
});
