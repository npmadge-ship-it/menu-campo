import type { AppData, Trip } from '../types';
import { createId } from './textUtils';

/**
 * Clones a trip's structure, meals, and extras with fresh IDs while resetting
 * all shopping check-offs (shoppingState) and quick items back to pending.
 */
export function duplicateTrip(sourceTrip: Trip): Trip {
  const now = new Date().toISOString();
  return {
    ...sourceTrip,
    id: createId('trip'),
    name: `${sourceTrip.name} (copia)`,
    days: sourceTrip.days.map((day) => ({
      date: day.date,
      almuerzo: {
        ...day.almuerzo,
        id: createId('meal'),
        ingredients: day.almuerzo.ingredients.map((i) => ({
          ...i,
          id: createId('ing'),
        })),
      },
      cena: {
        ...day.cena,
        id: createId('meal'),
        ingredients: day.cena.ingredients.map((i) => ({
          ...i,
          id: createId('ing'),
        })),
      },
    })),
    extras: sourceTrip.extras.map((e) => ({ ...e, id: createId('ing') })),
    quickItems: [],
    shoppingState: {},
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Marks a house basic as purchased in Compras, returning its status in Basics
 * back to "OK / En casa" (needed = false) and clearing stale trip shoppingState.
 */
export function markHouseBasicPurchased(
  appData: AppData,
  activeTrip: Trip,
  basicId: string
): AppData {
  const now = new Date().toISOString();
  const nextBasics = appData.basics.map((b) =>
    b.id === basicId ? { ...b, needed: false, updatedAt: now } : b
  );
  const nextShoppingState = { ...activeTrip.shoppingState };
  delete nextShoppingState[`basic:${basicId}`];

  const updatedTrip: Trip = {
    ...activeTrip,
    shoppingState: nextShoppingState,
    updatedAt: new Date().toISOString(),
  };

  return {
    ...appData,
    basics: nextBasics,
    trips: appData.trips.map((t) =>
      t.id === updatedTrip.id ? updatedTrip : t
    ),
  };
}
