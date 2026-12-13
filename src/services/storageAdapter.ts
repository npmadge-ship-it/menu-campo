import type { DocumentReference, Firestore } from 'firebase/firestore';
import type { AppData, SyncMode, SyncStatus, Trip } from '../types';
import {
  CURRENT_DATA_VERSION,
  LEGACY_SEED_TRIP_ID,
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
 * Safely migrates V1 payloads (without aisleOrder or with missing nested arrays),
 * merges missing catalog items, and non-destructively adds & activates the 6-day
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

  // Merge any newly added seed catalog items (e.g. Chimichurri, Palitos de brocheta, Carbón, Pan de hot dog)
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

  // Anti-old-cache migration: if old "Finde en el campo" exists from V1 and the 6-day
  // seed trip has not been added yet, prepend it and make it active without deleting any trip.
  const hasLegacySeedTrip = sanitizedTrips.some(
    (t) =>
      t.id === LEGACY_SEED_TRIP_ID ||
      normalizeText(t.name) === normalizeText('Finde en el campo')
  );
  const hasNew6DaySeedTrip = sanitizedTrips.some(
    (t) => t.id === SEED_TRIP_6D_ID
  );

  if (incomingVersion < CURRENT_DATA_VERSION && hasLegacySeedTrip && !hasNew6DaySeedTrip) {
    const sixDayTrip = createSeedTrip();
    sanitizedTrips = [sixDayTrip, ...sanitizedTrips];
    activeTripId = sixDayTrip.id;
    // Avoid duplicating Carbón if legacy V1 seed had bas-carbon marked needed while Extras already includes Carbón
    basics = basics.map((b) =>
      b.id === 'bas-carbon' ? { ...b, needed: false } : b
    );
  }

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
    combos: raw.combos,
    aisleOrder: normalizedAisleOrder,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

/**
 * Parses a raw JSON string from localStorage, migrating V1 payloads and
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
    // Persist immediately if migration upgraded schema/version so it runs only once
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
 * Recursively strip undefined properties before calling setDoc.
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

export interface StorageAdapter {
  readonly mode: SyncMode;
  subscribe(
    onData: (data: AppData) => void,
    onStatus: (status: SyncStatus) => void
  ): () => void;
  save(data: AppData): Promise<void>;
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
  onSnapshot: typeof import('firebase/firestore').onSnapshot;
}

class FirebaseStorageAdapter implements StorageAdapter {
  readonly mode: SyncMode = 'firebase';
  private config: FirebaseEnvConfig;
  private runtimePromise: Promise<FirestoreRuntime> | null = null;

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
              const normalized = normalizeAppData(snapshot.data());
              writeLocalData(normalized);
              onData(normalized);
            } else {
              const seed = readLocalData() ?? createInitialAppData();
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

  async save(data: AppData): Promise<void> {
    writeLocalData(data);
    const { docRef, setDoc } = await this.getRuntime();
    await setDoc(docRef, sanitizeForFirestore(data));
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
