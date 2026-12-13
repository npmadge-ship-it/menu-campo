import { describe, expect, it } from 'vitest';
import {
  PRESET_COMBOS,
  SEED_CATALOG,
  createInitialAppData,
} from '../data/seedData';
import {
  mergeOfflineAppData,
  mergePresetCombos,
  mergeShoppingStates,
  normalizeAppData,
} from '../services/storageAdapter';
import type { Combo, Trip } from '../types';
import {
  formatComboMealTag,
  scaleComboItems,
  scaleQuantityForDiners,
} from './comboScaling';
import {
  aggregateShoppingList,
  resolveConsolidatedUnit,
  serializeFingerprint,
} from './shoppingAggregator';

describe('V3.2 — Real consolidated unit resolution (Compras ⋯)', () => {
  it('prioritizes real consolidated unit over stale catalog defaultUnit', () => {
    const initial = createInitialAppData();
    const trip = initial.trips[0];

    // Simulate a catalog item whose defaultUnit was migrated to 'paq' while
    // the meal ingredient actually uses 'und' (e.g. Chorizo parrillero: 4 und)
    const staleCatalog = initial.catalog.map((c) =>
      c.id === 'cat-chorizo-parrillero' ? { ...c, defaultUnit: 'paq' as const } : c
    );

    const items = aggregateShoppingList(trip, initial.basics, staleCatalog);
    const chorizo = items.find((i) => i.ingredientId === 'cat-chorizo-parrillero');
    expect(chorizo).toBeDefined();
    expect(chorizo?.displayQuantity).toBe('4 und');
    expect(resolveConsolidatedUnit(chorizo!, staleCatalog)).toBe('und');

    const pollo = items.find((i) => i.ingredientId === 'cat-pechuga-pollo');
    expect(pollo).toBeDefined();
    expect(pollo?.displayQuantity).toBe('1.6 kg');
    expect(resolveConsolidatedUnit(pollo!, staleCatalog)).toBe('kg');
  });
});

describe('V3.2 — Conflict-free offline merge (storageAdapter)', () => {
  it('merges concurrent offline check-offs by Nicolás and Carmina without overwriting', () => {
    const localState = {
      'id:cat-pechuga-pollo': {
        checked: true,
        checkedBy: 'Nicolás' as const,
        checkedAt: '2026-12-13T10:00:00.000Z',
        updatedAt: '2026-12-13T10:00:00.000Z',
        checkedQuantitySnapshot: serializeFingerprint({
          grams: 1600,
          ml: 0,
          units: {},
          noQtyCount: 0,
        }),
      },
      'id:cat-tomate': {
        checked: false,
        updatedAt: '2026-12-13T09:00:00.000Z',
      },
    };

    const remoteState = {
      'id:cat-palta': {
        checked: true,
        checkedBy: 'Carmina' as const,
        checkedAt: '2026-12-13T10:01:00.000Z',
        updatedAt: '2026-12-13T10:01:00.000Z',
        checkedQuantitySnapshot: serializeFingerprint({
          grams: 0,
          ml: 0,
          units: { und: 4 },
          noQtyCount: 0,
        }),
      },
      'id:cat-tomate': {
        checked: true,
        checkedBy: 'Carmina' as const,
        checkedAt: '2026-12-13T10:02:00.000Z',
        updatedAt: '2026-12-13T10:02:00.000Z',
        checkedQuantitySnapshot: serializeFingerprint({
          grams: 0,
          ml: 0,
          units: { und: 6 },
          noQtyCount: 0,
        }),
      },
    };

    const merged = mergeShoppingStates(localState, remoteState);

    // Nicolás's check-off stays intact
    expect(merged['id:cat-pechuga-pollo']?.checked).toBe(true);
    expect(merged['id:cat-pechuga-pollo']?.checkedBy).toBe('Nicolás');
    // Carmina's distinct check-off stays intact
    expect(merged['id:cat-palta']?.checked).toBe(true);
    expect(merged['id:cat-palta']?.checkedBy).toBe('Carmina');
    // On conflict for the same item, newer timestamp (10:02 > 09:00) wins
    expect(merged['id:cat-tomate']?.checked).toBe(true);
    expect(merged['id:cat-tomate']?.checkedBy).toBe('Carmina');
  });

  it('merges full AppData preserving shopping check-offs and newer house basics', () => {
    const base = createInitialAppData();
    const local = {
      ...base,
      updatedAt: '2026-12-13T10:05:00.000Z',
      basics: base.basics.map((b) =>
        b.id === 'bas-aceite-vegetal'
          ? { ...b, needed: true, updatedAt: '2026-12-13T10:05:00.000Z' }
          : b
      ),
      trips: base.trips.map((t, i) =>
        i === 0
          ? {
              ...t,
              shoppingState: {
                'id:cat-pechuga-pollo': {
                  checked: true,
                  checkedBy: 'Nicolás' as const,
                  checkedAt: '2026-12-13T10:04:00.000Z',
                  updatedAt: '2026-12-13T10:04:00.000Z',
                },
              },
            }
          : t
      ),
    };

    const remote = {
      ...base,
      updatedAt: '2026-12-13T10:06:00.000Z',
      basics: base.basics.map((b) =>
        b.id === 'bas-sal'
          ? { ...b, needed: true, updatedAt: '2026-12-13T10:06:00.000Z' }
          : b
      ),
      trips: base.trips.map((t, i) =>
        i === 0
          ? {
              ...t,
              shoppingState: {
                'id:cat-palta': {
                  checked: true,
                  checkedBy: 'Carmina' as const,
                  checkedAt: '2026-12-13T10:06:00.000Z',
                  updatedAt: '2026-12-13T10:06:00.000Z',
                },
              },
            }
          : t
      ),
    };

    const merged = mergeOfflineAppData(local, remote);
    const mergedTrip = merged.trips[0];
    expect(mergedTrip.shoppingState['id:cat-pechuga-pollo']?.checked).toBe(true);
    expect(mergedTrip.shoppingState['id:cat-palta']?.checked).toBe(true);
    expect(merged.basics.find((b) => b.id === 'bas-aceite-vegetal')?.needed).toBe(true);
    expect(merged.basics.find((b) => b.id === 'bas-sal')?.needed).toBe(true);
  });
});

describe('V3.2 — Delta-Safe context subline (already bought + remaining)', () => {
  it('computes previouslyBoughtDisplay and deltaRemainingDisplay when quantity rises after check-off', () => {
    const trip: Trip = {
      id: 'trip-delta',
      name: 'Delta Test',
      startDate: '2026-12-15',
      endDate: '2026-12-15',
      defaultDiners: 2,
      days: [
        {
          date: '2026-12-15',
          almuerzo: {
            id: 'm1',
            type: 'almuerzo',
            enabled: true,
            diners: 2,
            tag: 'Almuerzo',
            ingredients: [
              {
                id: 'i1',
                ingredientId: 'cat-palta',
                name: 'Palta',
                category: 'Verduras y frutas',
                quantity: 3,
                unit: 'und',
                assignee: 'Sin asignar',
              },
              {
                id: 'i2',
                ingredientId: 'cat-pechuga-pollo',
                name: 'Pechuga de pollo',
                category: 'Carnes y aves',
                quantity: 1100,
                unit: 'g',
                assignee: 'Sin asignar',
              },
            ],
          },
          cena: {
            id: 'm2',
            type: 'cena',
            enabled: false,
            diners: 2,
            tag: '',
            ingredients: [],
          },
        },
      ],
      extras: [],
      quickItems: [],
      shoppingState: {
        'id:cat-palta': {
          checked: true,
          checkedQuantitySnapshot: serializeFingerprint({
            grams: 0,
            ml: 0,
            units: { und: 1 },
            noQtyCount: 0,
          }),
        },
        'id:cat-pechuga-pollo': {
          checked: true,
          checkedQuantitySnapshot: serializeFingerprint({
            grams: 400,
            ml: 0,
            units: {},
            noQtyCount: 0,
          }),
        },
      },
      createdAt: '2026-12-13T00:00:00Z',
      updatedAt: '2026-12-13T00:00:00Z',
    };

    const items = aggregateShoppingList(trip, [], SEED_CATALOG);
    const palta = items.find((i) => i.ingredientId === 'cat-palta');
    expect(palta?.checked).toBe(false);
    expect(palta?.isUpdated).toBe(true);
    expect(palta?.previouslyBoughtDisplay).toBe('1 und');
    expect(palta?.deltaRemainingDisplay).toBe('+2 und');

    const pollo = items.find((i) => i.ingredientId === 'cat-pechuga-pollo');
    expect(pollo?.checked).toBe(false);
    expect(pollo?.isUpdated).toBe(true);
    expect(pollo?.previouslyBoughtDisplay).toBe('400 g');
    expect(pollo?.deltaRemainingDisplay).toBe('+700 g');
  });
});

describe('V3.2 — 9 Calibrated 2p Preset Dishes & Smart Scaling', () => {
  it('idempotently merges all 9 preset-* dishes without duplicating or deleting user combos', () => {
    expect(PRESET_COMBOS).toHaveLength(9);

    const customCombo: Combo = {
      id: 'combo-user-custom',
      name: 'Ceviche del sábado',
      items: [
        {
          ingredientId: 'cat-pescado-blanco',
          name: 'Filete de pescado blanco',
          category: 'Pescados y mariscos',
          quantity: 500,
          unit: 'g',
        },
      ],
    };

    const firstMerge = mergePresetCombos([customCombo]);
    expect(firstMerge).toHaveLength(10);
    expect(firstMerge.some((c) => c.id === 'combo-user-custom')).toBe(true);
    expect(firstMerge.some((c) => c.id === 'preset-pollo-plancha')).toBe(true);
    expect(firstMerge.some((c) => c.id === 'preset-melt')).toBe(true);

    // Running merge again is strictly idempotent
    const secondMerge = mergePresetCombos(firstMerge);
    expect(secondMerge).toHaveLength(10);

    // V2 -> V3 migration in normalizeAppData merges presets cleanly
    const v2Raw = {
      ...createInitialAppData(),
      version: 2,
      combos: [customCombo],
    };
    const migrated = normalizeAppData(v2Raw);
    expect(migrated.version).toBeGreaterThanOrEqual(3);
    expect(migrated.combos).toHaveLength(10);
    expect(migrated.combos.some((c) => c.id === 'combo-user-custom')).toBe(true);
  });

  it('scales g/ml to multiples of 10, kg/L to 1 decimal, und to 0.5/int, and NEVER splits packages', () => {
    // Package units (paq, botella, atado): 1 for 1-3p, ceil(qty*diners/2) above
    expect(scaleQuantityForDiners(1, 'paq', 1, 2)).toBe(1);
    expect(scaleQuantityForDiners(1, 'paq', 2, 2)).toBe(1);
    expect(scaleQuantityForDiners(1, 'paq', 3, 2)).toBe(1);
    expect(scaleQuantityForDiners(1, 'paq', 4, 2)).toBe(2);
    expect(scaleQuantityForDiners(1, 'paq', 5, 2)).toBe(3);
    expect(scaleQuantityForDiners(1, 'botella', 3, 2)).toBe(1);
    expect(scaleQuantityForDiners(1, 'atado', 3, 2)).toBe(1);
    expect(scaleQuantityForDiners(1, 'atado', 4, 2)).toBe(2);

    // Grams & ml -> multiples of 10
    expect(scaleQuantityForDiners(350, 'g', 3, 2)).toBe(530);
    expect(scaleQuantityForDiners(400, 'g', 4, 2)).toBe(800);
    expect(scaleQuantityForDiners(250, 'ml', 3, 2)).toBe(380);

    // kg & L -> 1 decimal
    expect(scaleQuantityForDiners(1, 'kg', 3, 2)).toBe(1.5);
    expect(scaleQuantityForDiners(1.2, 'L', 3, 2)).toBe(1.8);

    // und -> 0.5 or integer
    expect(scaleQuantityForDiners(1, 'und', 3, 2)).toBe(1.5);
    expect(scaleQuantityForDiners(2, 'und', 3, 2)).toBe(3);

    // Full preset combo scaling check (Brochetas for 3p keeps palitos at 1 paq)
    const brochetas = PRESET_COMBOS.find((c) => c.id === 'preset-brochetas')!;
    const scaled3p = scaleComboItems(brochetas.items, 3, 2);
    expect(scaled3p.find((i) => i.ingredientId === 'cat-pechuga-pollo')?.quantity).toBe(600);
    expect(scaled3p.find((i) => i.ingredientId === 'cat-palitos-brocheta')?.quantity).toBe(1);
    expect(formatComboMealTag(brochetas)).toBe('Parrilla · Brochetas de pollo, choclo y papas');
  });
});
