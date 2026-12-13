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
export type QuickMealTag = (typeof QUICK_MEAL_TAGS)[number];

export interface ShoppingPriceEstimate {
  purchaseFormat?: string;
  checkoutPrice?: number;
  proratedPrice?: number;
  volatile?: boolean;
  buyNote?: string;
  optional?: boolean;
}

export interface PrepTask {
  id: string;
  text: string;
  done: boolean;
  timing?: string;
}

export interface RecipeNoteSection {
  title: string;
  bullets: string[];
}

export interface MealRecipe {
  steps: string[];
  tips?: RecipeNoteSection;
  generalNote?: string;
}

export interface CatalogItem {
  id: string;
  name: string;
  category: Category;
  defaultUnit: Unit;
  defaultEstimate?: ShoppingPriceEstimate;
}

export interface HouseBasic {
  id: string;
  name: string;
  needed: boolean;
  defaultUnit?: Unit;
  defaultQuantity?: number;
  note?: string;
  updatedAt?: string;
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
  /** Optional quick meal tag (e.g. 'Parrilla') applied automatically on 1-tap insert. */
  tag?: QuickMealTag;
  /** Reference diner count for scaling (defaults to 2). */
  baseDiners?: number;
  items: ComboItem[];
  recipe?: MealRecipe;
}

export interface MealSlot {
  id: string;
  type: MealType;
  enabled: boolean;
  diners: number;
  tag: string;
  ingredients: IngredientEntry[];
  recipe?: MealRecipe;
}

export interface TripDay {
  date: string; // YYYY-MM-DD
  prepTasks?: PrepTask[];
  almuerzo: MealSlot;
  cena: MealSlot;
}

export interface ShoppingItemState {
  checked: boolean;
  /** Snapshot of the quantity fingerprint at the time the item was checked (Delta-Safe). */
  checkedQuantitySnapshot?: string;
  checkedBy?: ProfileName;
  checkedAt?: string;
  /** Last modification timestamp for conflict-free offline merging across devices. */
  updatedAt?: string;
  overrideAssignee?: Assignee;
  overrideNote?: string;
  overrideQuantity?: number;
  overrideUnit?: Unit;
  actualPrice?: number;
  inHouseZero?: boolean;
  overrideCheckoutPrice?: number;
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
  generalNotes?: string[];
  inHouseNotes?: string;
  shoppingEstimates?: Record<string, ShoppingPriceEstimate>;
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
  /** Delta-Safe context: quantity already bought when previously checked (e.g. "1 und"). */
  previouslyBoughtDisplay?: string;
  /** Delta-Safe context: remaining quantity needed (e.g. "+2 und"). */
  deltaRemainingDisplay?: string;
  purchaseFormat?: string;
  estimatedCheckoutPrice?: number;
  estimatedProratedPrice?: number;
  actualPrice?: number;
  volatile?: boolean;
  buyNote?: string;
  inHouseZero?: boolean;
  sources: ShoppingSourceTrace[];
}

export type SyncMode = 'local' | 'firebase';

export type SyncStatus = 'local' | 'connecting' | 'synced' | 'offline' | 'error';

export type ActiveTab = 'viaje' | 'compras' | 'base';
