export type ProfileName = 'Nicolás' | 'Carmina';
export type Assignee = 'Sin asignar' | ProfileName;

export type Unit =
  | 'g'
  | 'kg'
  | 'und'
  | 'paq'
  | 'atado'
  | 'L'
  | 'ml'
  | 'botella';

export const UNITS: Unit[] = [
  'g',
  'kg',
  'und',
  'paq',
  'atado',
  'L',
  'ml',
  'botella',
];

export type Category =
  | 'Carnes y aves'
  | 'Pescados y mariscos'
  | 'Verduras y frutas'
  | 'Lácteos y huevos'
  | 'Abarrotes y granos'
  | 'Panadería y congelados'
  | 'Bebidas y hielo'
  | 'Básicos de casa / Parrilla'
  | 'Otros';

export type CategoryId = Category;

export const CATEGORIES: Category[] = [
  'Carnes y aves',
  'Pescados y mariscos',
  'Verduras y frutas',
  'Lácteos y huevos',
  'Abarrotes y granos',
  'Panadería y congelados',
  'Bebidas y hielo',
  'Básicos de casa / Parrilla',
  'Otros',
];

export type MealType = 'almuerzo' | 'cena';

export const QUICK_MEAL_TAGS = ['Parrilla', 'Sobras', 'Comer afuera'] as const;

export interface CatalogItem {
  id: string;
  name: string;
  category: Category;
  defaultUnit: Unit;
}

export interface HouseBasic {
  id: string;
  name: string;
  needed: boolean;
  defaultUnit?: Unit;
  defaultQuantity?: number;
  note?: string;
}

export interface IngredientEntry {
  id: string;
  ingredientId?: string;
  name: string;
  category: Category;
  quantity?: number;
  unit?: Unit;
  assignee: Assignee;
  note?: string;
}

export interface ComboItem {
  ingredientId?: string;
  name: string;
  category: Category;
  quantity?: number;
  unit?: Unit;
  note?: string;
}

export interface Combo {
  id: string;
  name: string;
  items: ComboItem[];
}

export interface MealSlot {
  id: string;
  type: MealType;
  enabled: boolean;
  diners: number;
  tag: string;
  ingredients: IngredientEntry[];
}

export interface TripDay {
  date: string; // YYYY-MM-DD
  almuerzo: MealSlot;
  cena: MealSlot;
}

export interface ShoppingItemState {
  checked: boolean;
  /** Snapshot of the quantity fingerprint at the time the item was checked (Delta-Safe). */
  checkedQuantitySnapshot?: string;
  checkedBy?: ProfileName;
  checkedAt?: string;
  overrideAssignee?: Assignee;
  overrideNote?: string;
  overrideQuantity?: number;
  overrideUnit?: Unit;
}

export interface Trip {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  defaultDiners: number;
  days: TripDay[];
  extras: IngredientEntry[];
  quickItems: IngredientEntry[];
  shoppingState: Record<string, ShoppingItemState>;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  version: number;
  activeTripId: string;
  trips: Trip[];
  catalog: CatalogItem[];
  basics: HouseBasic[];
  combos: Combo[];
  /** Optional custom supermarket aisle order (V2). Defaults to CATEGORIES when absent. */
  aisleOrder?: CategoryId[];
  updatedAt: string;
}

export interface ShoppingSourceTrace {
  label: string; // e.g., "Sáb Almuerzo" | "Extras" | "Básico de casa" | "Ítem rápido"
  quantityDisplay: string;
  note?: string;
}

export interface QuantityFingerprint {
  grams: number;
  ml: number;
  units: Record<string, number>;
  noQtyCount: number;
}

export interface AggregatedShoppingItem {
  key: string;
  ingredientId?: string;
  basicId?: string;
  quickItemId?: string;
  name: string;
  category: Category;
  displayQuantity: string;
  /** Auto-summed quantity before any manual override in Compras. */
  autoDisplayQuantity: string;
  overrideQuantity?: number;
  overrideUnit?: Unit;
  quantitySignature: string;
  fingerprint: QuantityFingerprint;
  assignee: Assignee;
  /** Displayed on main row only when manual shopping note or single-source item. */
  note: string;
  checked: boolean;
  /** True when the item was checked earlier but more quantity was added afterwards. */
  isUpdated: boolean;
  sources: ShoppingSourceTrace[];
}

export type SyncMode = 'local' | 'firebase';

export type SyncStatus = 'local' | 'connecting' | 'synced' | 'offline' | 'error';

export type ActiveTab = 'viaje' | 'compras' | 'base';
