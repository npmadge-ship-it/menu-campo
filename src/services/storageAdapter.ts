import type { DocumentReference, Firestore } from 'firebase/firestore';
import type {
  AppData,
  Combo,
  HouseBasic,
  ShoppingItemState,
  SyncMode,
  SyncStatus,
  Trip,
} from '../types';
import {
  CURRENT_DATA_VERSION,
  LEGACY_SEED_TRIP_ID,
  PRESET_COMBOS,
  SEED_CATALOG,
  SEED_TRIP_6D_ID,
  createInitialAppData,
  createSeedTrip,
} from '../data/seedData';
import { resolveAisleOrder } from '../utils/shoppingAggregator';
import { normalizeText } from '../utils/textUtils';

export const LOCAL_STORAGE_KEY = 'menu_campo_app_data_v1';
const FIRESTORE_COLLECTION = 'menuCampoSpaces';
const DEFAULT_FIRESTORE_DOC_ID = 'shared-household';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  spaceId: string;
}

export function getFirebaseEnvConfig(): FirebaseEnvConfig | null {
  const env = import.meta.env;
  const apiKey = env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.appspot.com`,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId,
    spaceId: env.VITE_FIREBASE_SPACE_ID?.trim() || DEFAULT_FIRESTORE_DOC_ID,
  };
}

/**
 * Idempotently merges the 9 calibrated preset meals (preset-*) by ID without
 * overwriting or duplicating existing user combos.
 */
export function mergePresetCombos(existingCombos: Combo[]): Combo[] {
  const existingIds = new Set(existingCombos.map((c) => c.id));
  const merged = [...existingCombos];
  for (const preset of PRESET_COMBOS) {
    if (!existingIds.has(preset.id)) {
      merged.push({
        ...preset,
        items: preset.items.map((item) => ({ ...item })),
      });
    }
  }
  return merged;
}

function getStateTimestamp(state?: ShoppingItemState): string {
  if (!state) return '';
  return state.updatedAt || state.checkedAt || '';
}

/**
 * Conflict-free per-item merge of two shoppingState maps using item timestamps
 * (`updatedAt` / `checkedAt`) so concurrent offline check-offs by Nicolás and
 * Carmina never overwrite each other.
 */
export function mergeShoppingStates(
  localState: Record<string, ShoppingItemState>,
  remoteState: Record<string, ShoppingItemState>
): Record<string, ShoppingItemState> {
  const merged: Record<string, ShoppingItemState> = {};
  const allKeys = new Set([
    ...Object.keys(localState),
    ...Object.keys(remoteState),
  ]);

  for (const key of allKeys) {
    const localItem = localState[key];
    const remoteItem = remoteState[key];

    if (localItem && !remoteItem) {
      merged[key] = localItem;
    } else if (!localItem && remoteItem) {
      merged[key] = remoteItem;
    } else if (localItem && remoteItem) {
      const localTs = getStateTimestamp(localItem);
      const remoteTs = getStateTimestamp(remoteItem);
      if (localTs && remoteTs) {
        merged[key] = localTs >= remoteTs ? localItem : remoteItem;
      } else if (localTs && !remoteTs) {
        merged[key] = localItem;
      } else if (!localTs && remoteTs) {
        merged[key] = remoteItem;
      } else {
        // Equal / missing timestamps: preserve checked state if either checked
        merged[key] = localItem.checked ? localItem : remoteItem;
      }
    }
  }

  return merged;
}

function mergeBasicsByTimestamp(
  localBasics: HouseBasic[],
  remoteBasics: HouseBasic[]
): HouseBasic[] {
  const localMap = new Map(localBasics.map((b) => [b.id, b]));
  const result: HouseBasic[] = [];
  const seen = new Set<string>();

  for (const remote of remoteBasics) {
    seen.add(remote.id);
    const local = localMap.get(remote.id);
    if (!local) {
      result.push(remote);
      continue;
    }
    const localTs = local.updatedAt || '';
    const remoteTs = remote.updatedAt || '';
    if (localTs > remoteTs) {
      result.push(local);
    } else {
      result.push(remote);
    }
  }

  for (const local of localBasics) {
    if (!seen.has(local.id)) {
      result.push(local);
    }
  }

  return result;
}

/**
 * Conflict-free merge between local offline state and incoming remote Firestore snapshot.
 * Preserves concurrent per-item check-offs across devices instead of blind whole-doc overwrite.
 */
export function mergeOfflineAppData(localData: AppData, remoteData: AppData): AppData {
  const localTripsById = new Map(localData.trips.map((t) => [t.id, t]));
  const seenTripIds = new Set<string>();

  const mergedTrips: Trip[] = remoteData.trips.map((remoteTrip) => {
    seenTripIds.add(remoteTrip.id);
    const localTrip = localTripsById.get(remoteTrip.id);
    if (!localTrip) return remoteTrip;

    const mergedShoppingState = mergeShoppingStates(
      localTrip.shoppingState,
      remoteTrip.shoppingState
    );

    const preferLocalStructure =
      (localTrip.updatedAt || '') > (remoteTrip.updatedAt || '');
    const baseTrip = preferLocalStructure ? localTrip : remoteTrip;

    return {
      ...baseTrip,
      shoppingState: mergedShoppingState,
      updatedAt:
        (localTrip.updatedAt || '') >= (remoteTrip.updatedAt || '')
          ? localTrip.updatedAt
          : remoteTrip.updatedAt,
    };
  });

  // Keep trips created locally while offline if remote hasn't seen them yet
  for (const localTrip of localData.trips) {
    if (!seenTripIds.has(localTrip.id) && (localTrip.createdAt || '') > (remoteData.updatedAt || '')) {
      mergedTrips.unshift(localTrip);
    }
  }

  const preferLocalRoot = (localData.updatedAt || '') > (remoteData.updatedAt || '');
  const baseRoot = preferLocalRoot ? localData : remoteData;

  return {
    ...baseRoot,
    trips: mergedTrips,
    basics: mergeBasicsByTimestamp(localData.basics, remoteData.basics),
    updatedAt:
      (localData.updatedAt || '') >= (remoteData.updatedAt || '')
        ? localData.updatedAt
        : remoteData.updatedAt,
  };
}

function sanitizeTrip(rawTrip: unknown): Trip | null {
  if (!rawTrip || typeof rawTrip !== 'object') return null;
  const t = rawTrip as Partial<Trip>;
  if (typeof t.id !== 'string' || !t.id.trim()) return null;
  const now = new Date().toISOString();

  const days = Array.isArray(t.days)
    ? t.days
        .filter((d): d is Trip['days'][number] => Boolean(d && typeof d === 'object' && typeof d.date === 'string'))
        .map((d) => ({
          date: d.date,
          almuerzo: {
            id: d.almuerzo?.id || `${d.date}-almuerzo`,
            type: 'almuerzo' as const,
            enabled: d.almuerzo?.enabled ?? true,
            diners: typeof d.almuerzo?.diners === 'number' && d.almuerzo.diners > 0 ? d.almuerzo.diners : 2,
            tag: typeof d.almuerzo?.tag === 'string' ? d.almuerzo.tag : '',
            ingredients: Array.isArray(d.almuerzo?.ingredients) ? d.almuerzo.ingredients : [],
          },
          cena: {
            id: d.cena?.id || `${d.date}-cena`,
            type: 'cena' as const,
            enabled: d.cena?.enabled ?? true,
            diners: typeof d.cena?.diners === 'number' && d.cena.diners > 0 ? d.cena.diners : 2,
            tag: typeof d.cena?.tag === 'string' ? d.cena.tag : '',
            ingredients: Array.isArray(d.cena?.ingredients) ? d.cena.ingredients : [],
          },
        }))
    : [];

  return {
    id: t.id,
    name: typeof t.name === 'string' && t.name.trim() ? t.name : 'Viaje al campo',
    startDate: typeof t.startDate === 'string' ? t.startDate : now.slice(0, 10),
    endDate: typeof t.endDate === 'string' ? t.endDate : now.slice(0, 10),
    defaultDiners:
      typeof t.defaultDiners === 'number' && t.defaultDiners > 0 ? t.defaultDiners : 2,
    days,
    extras: Array.isArray(t.extras) ? t.extras : [],
    quickItems: Array.isArray(t.quickItems) ? t.quickItems : [],
    shoppingState:
      t.shoppingState && typeof t.shoppingState === 'object' && !Array.isArray(t.shoppingState)
        ? t.shoppingState
        : {},
    createdAt: typeof t.createdAt === 'string' ? t.createdAt : now,
    updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : now,
  };
}

export function isValidAppData(raw: unknown): raw is AppData {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<AppData>;
  return (
    Array.isArray(candidate.trips) &&
    candidate.trips.length > 0 &&
    Array.isArray(candidate.catalog) &&
    Array.isArray(candidate.basics) &&
    Array.isArray(candidate.combos) &&
    typeof candidate.activeTripId === 'string'
  );
}

/**
 * Safely migrates V1/V2 payloads, merges missing catalog items and the 9 calibrated
 * preset meals (idempotent by ID), and non-destructively adds & activates the 6-day
 * seed trip if the legacy "Finde en el campo" seed trip is present in old caches.
 */
export function normalizeAppData(raw: unknown): AppData {
  if (!isValidAppData(raw)) {
    return createInitialAppData();
  }

  let sanitizedTrips = raw.trips
    .map((trip) => sanitizeTrip(trip))
    .filter((trip): trip is Trip => trip !== null);

  if (sanitizedTrips.length === 0) {
    return createInitialAppData();
  }

  // Merge any newly added seed catalog items
  const existingIds = new Set(raw.catalog.map((c) => c.id));
  const existingNames = new Set(raw.catalog.map((c) => normalizeText(c.name)));
  const mergedCatalog = [...raw.catalog];
  for (const seedItem of SEED_CATALOG) {
    if (!existingIds.has(seedItem.id) && !existingNames.has(normalizeText(seedItem.name))) {
      mergedCatalog.push({ ...seedItem });
    }
  }

  const incomingVersion = typeof raw.version === 'number' ? raw.version : 1;
  let activeTripId = raw.activeTripId;
  let basics = raw.basics;

  // V1 -> V2+ anti-old-cache migration: add & activate 6-day trip non-destructively
  const hasLegacySeedTrip = sanitizedTrips.some(
    (t) =>
      t.id === LEGACY_SEED_TRIP_ID ||
      normalizeText(t.name) === normalizeText('Finde en el campo')
  );
  const hasNew6DaySeedTrip = sanitizedTrips.some(
    (t) => t.id === SEED_TRIP_6D_ID
  );

  if (incomingVersion < 2 && hasLegacySeedTrip && !hasNew6DaySeedTrip) {
    const sixDayTrip = createSeedTrip();
    sanitizedTrips = [sixDayTrip, ...sanitizedTrips];
    activeTripId = sixDayTrip.id;
    basics = basics.map((b) =>
      b.id === 'bas-carbon' ? { ...b, needed: false } : b
    );
  }

  // V2 -> V3 idempotent merge of the 9 calibrated 2p preset dishes by ID
  const mergedCombos =
    incomingVersion < CURRENT_DATA_VERSION
      ? mergePresetCombos(raw.combos)
      : raw.combos;

  const hasActive = sanitizedTrips.some((t) => t.id === activeTripId);
  const normalizedAisleOrder = Array.isArray(raw.aisleOrder)
    ? resolveAisleOrder(raw.aisleOrder)
    : undefined;

  return {
    version: Math.max(incomingVersion, CURRENT_DATA_VERSION),
    activeTripId: hasActive ? activeTripId : sanitizedTrips[0].id,
    trips: sanitizedTrips,
    catalog: mergedCatalog,
    basics,
    combos: mergedCombos,
    aisleOrder: normalizedAisleOrder,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

/**
 * Parses a raw JSON string from localStorage, migrating V1/V2 payloads and
 * falling back cleanly to seed data if corrupt or invalid.
 */
export function parseStoredAppData(rawJson: string | null): AppData {
  if (!rawJson) {
    return createInitialAppData();
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return normalizeAppData(parsed);
  } catch {
    return createInitialAppData();
  }
}

function readLocalData(): AppData | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const normalized = parseStoredAppData(raw);
    writeLocalData(normalized);
    return normalized;
  } catch {
    return null;
  }
}

function writeLocalData(data: AppData): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode errors safely
  }
}

/**
 * Firestore rejects undefined field values anywhere in a document payload.
 * Recursively strip undefined properties before calling setDoc/updateDoc.
 */
function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        result[k] = sanitizeForFirestore(v);
      }
    }
    return result as T;
  }
  return value;
}

export interface GranularPatch {
  field: 'trips' | 'basics' | 'catalog' | 'combos' | 'aisleOrder' | 'activeTripId';
}

export interface StorageAdapter {
  readonly mode: SyncMode;
  subscribe(
    onData: (data: AppData) => void,
    onStatus: (status: SyncStatus) => void
  ): () => void;
  save(data: AppData, patch?: GranularPatch): Promise<void>;
}

class LocalStorageAdapter implements StorageAdapter {
  readonly mode: SyncMode = 'local';

  subscribe(
    onData: (data: AppData) => void,
    onStatus: (status: SyncStatus) => void
  ): () => void {
    onStatus('local');
    let data = readLocalData();
    if (!data) {
      data = createInitialAppData();
      writeLocalData(data);
    }
    onData(data);

    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === LOCAL_STORAGE_KEY && event.newValue) {
        onData(parseStoredAppData(event.newValue));
      }
    };

    window.addEventListener('storage', handleStorageEvent);
    return () => window.removeEventListener('storage', handleStorageEvent);
  }

  async save(data: AppData): Promise<void> {
    writeLocalData(data);
  }
}

interface FirestoreRuntime {
  db: Firestore;
  docRef: DocumentReference;
  setDoc: typeof import('firebase/firestore').setDoc;
  updateDoc: typeof import('firebase/firestore').updateDoc;
  onSnapshot: typeof import('firebase/firestore').onSnapshot;
}

class FirebaseStorageAdapter implements StorageAdapter {
  readonly mode: SyncMode = 'firebase';
  private config: FirebaseEnvConfig;
  private runtimePromise: Promise<FirestoreRuntime> | null = null;
  private lastRemoteSnapshot: AppData | null = null;
  private docExistsRemote = false;

  constructor(config: FirebaseEnvConfig) {
    this.config = config;
  }

  private async getRuntime(): Promise<FirestoreRuntime> {
    if (!this.runtimePromise) {
      this.runtimePromise = (async () => {
        const [{ initializeApp, getApps }, firestoreMod] = await Promise.all([
          import('firebase/app'),
          import('firebase/firestore'),
        ]);

        const existingApps = getApps();
        let db: Firestore;
        if (existingApps.length > 0) {
          db = firestoreMod.getFirestore(existingApps[0]);
        } else {
          const app = initializeApp(this.config);
          try {
            db = firestoreMod.initializeFirestore(app, {
              localCache: firestoreMod.persistentLocalCache({
                tabManager: firestoreMod.persistentMultipleTabManager(),
              }),
            });
          } catch {
            db = firestoreMod.getFirestore(app);
          }
        }

        const docRef = firestoreMod.doc(
          db,
          FIRESTORE_COLLECTION,
          this.config.spaceId
        );
        return {
          db,
          docRef,
          setDoc: firestoreMod.setDoc,
          updateDoc: firestoreMod.updateDoc,
          onSnapshot: firestoreMod.onSnapshot,
        };
      })();
    }
    return this.runtimePromise;
  }

  subscribe(
    onData: (data: AppData) => void,
    onStatus: (status: SyncStatus) => void
  ): () => void {
    onStatus('connecting');

    const cached = readLocalData();
    if (cached) {
      onData(cached);
    }

    let disposed = false;
    let unsubscribeSnapshot: (() => void) | null = null;

    const handleOnline = () => onStatus('synced');
    const handleOffline = () => onStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    void this.getRuntime()
      .then(({ docRef, onSnapshot, setDoc }) => {
        if (disposed) return;
        unsubscribeSnapshot = onSnapshot(
          docRef,
          { includeMetadataChanges: true },
          (snapshot) => {
            if (snapshot.exists()) {
              this.docExistsRemote = true;
              const remoteNormalized = normalizeAppData(snapshot.data());
              const currentLocal = readLocalData();
              // Merge per-item timestamps so offline check-offs from another device are preserved
              const merged = currentLocal
                ? mergeOfflineAppData(currentLocal, remoteNormalized)
                : remoteNormalized;

              this.lastRemoteSnapshot = merged;
              writeLocalData(merged);
              onData(merged);
            } else {
              const seed = readLocalData() ?? createInitialAppData();
              this.lastRemoteSnapshot = seed;
              writeLocalData(seed);
              onData(seed);
              void setDoc(docRef, sanitizeForFirestore(seed)).catch(() => {
                // Firestore offline cache will sync when back online
              });
            }

            if (snapshot.metadata.fromCache && !navigator.onLine) {
              onStatus('offline');
            } else {
              onStatus('synced');
            }
          },
          () => {
            onStatus(navigator.onLine ? 'error' : 'offline');
            const fallback = readLocalData() ?? createInitialAppData();
            onData(fallback);
          }
        );
      })
      .catch(() => {
        if (disposed) return;
        onStatus(navigator.onLine ? 'error' : 'offline');
        const fallback = readLocalData() ?? createInitialAppData();
        onData(fallback);
      });

    return () => {
      disposed = true;
      unsubscribeSnapshot?.();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }

  async save(data: AppData, patch?: GranularPatch): Promise<void> {
    const mergedToSave = this.lastRemoteSnapshot
      ? mergeOfflineAppData(data, this.lastRemoteSnapshot)
      : data;

    this.lastRemoteSnapshot = mergedToSave;
    writeLocalData(mergedToSave);

    const { docRef, setDoc, updateDoc } = await this.getRuntime();

    // Use granular updateDoc when the document already exists remotely and only one top-level slice changed
    if (this.docExistsRemote && patch) {
      const payload: Record<string, unknown> = {
        [patch.field]: sanitizeForFirestore(mergedToSave[patch.field]),
        updatedAt: mergedToSave.updatedAt,
      };
      try {
        await updateDoc(docRef, payload);
        return;
      } catch {
        // Fall through to full sanitized setDoc if document does not exist yet
      }
    }

    await setDoc(docRef, sanitizeForFirestore(mergedToSave), { merge: true });
    this.docExistsRemote = true;
  }
}

let cachedAdapter: StorageAdapter | null = null;

export function getStorageAdapter(): StorageAdapter {
  if (cachedAdapter) return cachedAdapter;
  const firebaseConfig = getFirebaseEnvConfig();
  if (firebaseConfig) {
    cachedAdapter = new FirebaseStorageAdapter(firebaseConfig);
    return cachedAdapter;
  }
  cachedAdapter = new LocalStorageAdapter();
  return cachedAdapter;
}
