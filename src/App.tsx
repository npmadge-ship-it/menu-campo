import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveTab,
  AggregatedShoppingItem,
  AppData,
  CatalogItem,
  CategoryId,
  Combo,
  HouseBasic,
  IngredientEntry,
  MealType,
  ProfileName,
  SyncStatus,
  Trip,
} from './types';
import {
  YOGURT_GRIEGO_CATALOG_ITEM,
  createInitialAppData,
} from './data/seedData';
import { useWakeLock } from './hooks/useWakeLock';
import {
  applyMappedAiPlanToTrip,
  type AiPlanApplyMode,
  type MappedAiPlan,
} from './services/aiMenuPlanner';
import {
  getStorageAdapter,
  type GranularPatch,
} from './services/storageAdapter';
import {
  aggregateShoppingList,
  formatShoppingListForWhatsApp,
} from './utils/shoppingAggregator';
import { createId } from './utils/textUtils';
import { duplicateTrip, markHouseBasicPurchased } from './utils/tripUtils';
import { AiMenuPlannerSheet } from './components/AiMenuPlannerSheet';
import { BaseTab } from './components/BaseTab';
import { BottomNav } from './components/BottomNav';
import { CommandPalette } from './components/CommandPalette';
import { ComprasTab, type QuickEditShoppingPayload } from './components/ComprasTab';
import { ConfirmModal } from './components/ConfirmModal';
import { PinGate } from './components/PinGate';
import { ProfileGate } from './components/ProfileGate';
import { SettingsSheet } from './components/SettingsSheet';
import { Toast, type ToastMessage } from './components/Toast';
import { TopBar } from './components/TopBar';
import { ViajeTab } from './components/ViajeTab';

const UNLOCK_STORAGE_KEY = 'menu_campo_unlocked_v1';
const PROFILE_STORAGE_KEY = 'menu_campo_profile_v1';

function readSavedProfile(): ProfileName | null {
  try {
    const val = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (val === 'Nicolás' || val === 'Carmina') return val;
    return null;
  } catch {
    return null;
  }
}

function readUnlocked(): boolean {
  try {
    return window.localStorage.getItem(UNLOCK_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function App() {
  const expectedPin = (import.meta.env.VITE_APP_PIN?.trim() || '2026').slice(0, 4);
  const adapter = useMemo(() => getStorageAdapter(), []);

  const [unlocked, setUnlocked] = useState<boolean>(() => readUnlocked());
  const [profile, setProfile] = useState<ProfileName | null>(() => readSavedProfile());
  const [appData, setAppData] = useState<AppData | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    adapter.mode === 'local' ? 'local' : 'connecting'
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('viaje');
  const [shoppingMode, setShoppingMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aisleOrderOpen, setAisleOrderOpen] = useState(false);
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Keep screen awake automatically while Modo Súper is enabled (with iOS Safari visibilitychange fix)
  const wakeLock = useWakeLock(unlocked && Boolean(profile) && shoppingMode);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (
      text: string,
      onUndo?: () => void,
      options?: { actionLabel?: string; onAction?: () => void; persistent?: boolean }
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: createId('toast'),
        text,
        onUndo,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });
      if (!options?.persistent) {
        toastTimerRef.current = window.setTimeout(() => {
          setToast(null);
          toastTimerRef.current = null;
        }, 5000);
      }
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  // Listen for Service Worker updates (including any buffered before React mounted)
  useEffect(() => {
    const triggerRefreshToast = (applyUpdate?: () => void) => {
      if (!applyUpdate) return;
      showToast('Nueva versión lista', undefined, {
        actionLabel: 'Actualizar',
        onAction: applyUpdate,
        persistent: true,
      });
    };

    const pending = (
      window as Window & { __menuCampoPendingUpdate?: () => void }
    ).__menuCampoPendingUpdate;
    if (pending) {
      triggerRefreshToast(pending);
    }

    const handlePwaRefresh = (event: Event) => {
      const detail = (event as CustomEvent<{ applyUpdate?: () => void }>).detail;
      triggerRefreshToast(detail?.applyUpdate);
    };
    window.addEventListener('pwa:need-refresh', handlePwaRefresh);
    return () => {
      window.removeEventListener('pwa:need-refresh', handlePwaRefresh);
    };
  }, [showToast]);

  useEffect(() => {
    const unsubscribe = adapter.subscribe(
      (data) => setAppData(data),
      (status) => setSyncStatus(status)
    );
    return () => {
      unsubscribe();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [adapter]);

  const commitData = useCallback(
    (next: AppData, patch?: GranularPatch) => {
      const stamped: AppData = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      setAppData(stamped);
      void adapter.save(stamped, patch).catch(() => {
        showToast('Guardado en modo local');
      });
    },
    [adapter, showToast]
  );

  const handleUnlock = () => {
    try {
      window.localStorage.setItem(UNLOCK_STORAGE_KEY, 'true');
    } catch {
      // Ignore private browsing errors
    }
    setUnlocked(true);
  };

  const handleLockPin = () => {
    try {
      window.localStorage.removeItem(UNLOCK_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setUnlocked(false);
  };

  const handleSelectProfile = (nextProfile: ProfileName) => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, nextProfile);
    } catch {
      // Ignore
    }
    setProfile(nextProfile);
  };

  const handleToggleProfile = () => {
    const next: ProfileName = profile === 'Nicolás' ? 'Carmina' : 'Nicolás';
    handleSelectProfile(next);
    showToast(`Perfil activo: ${next}`);
  };

  const handleToggleShoppingMode = () => {
    setShoppingMode((prev) => {
      const next = !prev;
      if (next) {
        setActiveTab('compras');
        showToast('Modo Súper activo');
      } else {
        showToast('Modo Súper desactivado');
      }
      return next;
    });
  };

  const activeTrip = useMemo<Trip | null>(() => {
    if (!appData || appData.trips.length === 0) return null;
    return (
      appData.trips.find((t) => t.id === appData.activeTripId) ?? appData.trips[0]
    );
  }, [appData]);

  const aggregatedItems = useMemo<AggregatedShoppingItem[]>(() => {
    if (!appData || !activeTrip) return [];
    return aggregateShoppingList(
      activeTrip,
      appData.basics,
      appData.catalog,
      appData.aisleOrder
    );
  }, [appData, activeTrip]);

  const pendingCount = useMemo(
    () => aggregatedItems.filter((item) => !item.checked).length,
    [aggregatedItems]
  );

  if (!unlocked) {
    return <PinGate expectedPin={expectedPin} onUnlock={handleUnlock} />;
  }

  if (!profile) {
    return <ProfileGate onSelect={handleSelectProfile} />;
  }

  if (!appData || !activeTrip) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#ECEAE4] text-sm font-medium text-[#575A55]">
        Cargando Menú Campo...
      </div>
    );
  }

  // --- Handlers ---
  const handleSelectTrip = (tripId: string) => {
    commitData({ ...appData, activeTripId: tripId }, { field: 'activeTripId' });
  };

  const handleCreateTrip = (newTrip: Trip) => {
    commitData({
      ...appData,
      activeTripId: newTrip.id,
      trips: [newTrip, ...appData.trips],
    });
    showToast(`Viaje "${newTrip.name}" creado`);
  };

  const handleDuplicateTrip = (sourceTrip: Trip) => {
    const duplicated = duplicateTrip(sourceTrip);
    commitData({
      ...appData,
      activeTripId: duplicated.id,
      trips: [duplicated, ...appData.trips],
    });
    showToast('Viaje duplicado con compras en pendiente');
  };

  const handleDeleteTrip = (tripId: string) => {
    const remaining = appData.trips.filter((t) => t.id !== tripId);
    if (remaining.length === 0) return;
    commitData({
      ...appData,
      activeTripId: remaining[0].id,
      trips: remaining,
    });
    showToast('Viaje eliminado');
  };

  const handleUpdateTrip = (
    updatedTrip: Trip,
    undoMessage?: string,
    previousTrip?: Trip
  ) => {
    const previousData = appData;
    const nextData: AppData = {
      ...appData,
      trips: appData.trips.map((t) => (t.id === updatedTrip.id ? updatedTrip : t)),
    };
    commitData(nextData, { field: 'trips' });
    if (undoMessage && previousTrip) {
      showToast(undoMessage, () => {
        commitData(previousData, { field: 'trips' });
      });
    }
  };

  const handleApplyAiMenuPlan = (
    mapped: MappedAiPlan,
    mode: AiPlanApplyMode
  ) => {
    const previousData = appData;
    const updatedTrip = applyMappedAiPlanToTrip(activeTrip, mapped, mode);

    let nextCatalog = appData.catalog;
    if (mapped.newCatalogItems.length > 0) {
      const map = new Map(appData.catalog.map((c) => [c.id, c]));
      for (const item of mapped.newCatalogItems) {
        map.set(item.id, item);
      }
      nextCatalog = [...map.values()];
    }

    const nextData: AppData = {
      ...appData,
      catalog: nextCatalog,
      trips: appData.trips.map((t) =>
        t.id === updatedTrip.id ? updatedTrip : t
      ),
    };

    commitData(nextData);
    showToast(
      mode === 'append'
        ? `Se agregaron ${mapped.days.length} días al viaje`
        : `Viaje actualizado con ${mapped.days.length} días`,
      () => {
        commitData(previousData);
      }
    );
  };

  const handleAddCatalogItems = (itemsToAdd: CatalogItem[]) => {
    if (itemsToAdd.length === 0) return;
    const map = new Map(appData.catalog.map((c) => [c.id, c]));
    for (const item of itemsToAdd) {
      map.set(item.id, item);
    }
    commitData({ ...appData, catalog: [...map.values()] }, { field: 'catalog' });
  };

  const handleAddCatalogItem = (item: CatalogItem) => {
    handleAddCatalogItems([item]);
  };

  const handleDeleteCatalogItem = (item: CatalogItem) => {
    const previousData = appData;
    commitData(
      {
        ...appData,
        catalog: appData.catalog.filter((c) => c.id !== item.id),
      },
      { field: 'catalog' }
    );
    showToast(`Eliminado del catálogo: ${item.name}`, () => {
      commitData(previousData, { field: 'catalog' });
    });
  };

  const handleToggleBasic = (basicId: string) => {
    const target = appData.basics.find((b) => b.id === basicId);
    if (!target) return;
    const now = new Date().toISOString();
    const nextNeeded = !target.needed;
    const nextBasics = appData.basics.map((b) =>
      b.id === basicId ? { ...b, needed: nextNeeded, updatedAt: now } : b
    );

    const nextShoppingState = { ...activeTrip.shoppingState };
    delete nextShoppingState[`basic:${basicId}`];

    const updatedTrip: Trip = {
      ...activeTrip,
      shoppingState: nextShoppingState,
      updatedAt: now,
    };

    commitData({
      ...appData,
      basics: nextBasics,
      trips: appData.trips.map((t) => (t.id === updatedTrip.id ? updatedTrip : t)),
    });
    showToast(
      nextNeeded
        ? `"${target.name}" agregado a Compras`
        : `"${target.name}" marcado OK en casa`
    );
  };

  const handleSaveBasic = (basic: HouseBasic) => {
    const stampedBasic: HouseBasic = {
      ...basic,
      updatedAt: new Date().toISOString(),
    };
    const exists = appData.basics.some((b) => b.id === basic.id);
    const nextBasics = exists
      ? appData.basics.map((b) => (b.id === basic.id ? stampedBasic : b))
      : [...appData.basics, stampedBasic];
    commitData({ ...appData, basics: nextBasics }, { field: 'basics' });
    showToast(exists ? 'Básico actualizado' : 'Básico agregado');
  };

  const handleDeleteBasic = (basic: HouseBasic) => {
    const previousData = appData;
    commitData(
      {
        ...appData,
        basics: appData.basics.filter((b) => b.id !== basic.id),
      },
      { field: 'basics' }
    );
    showToast(`Eliminado: ${basic.name}`, () =>
      commitData(previousData, { field: 'basics' })
    );
  };

  const handleSaveCombo = (combo: Combo) => {
    const exists = appData.combos.some((c) => c.id === combo.id);
    const nextCombos = exists
      ? appData.combos.map((c) => (c.id === combo.id ? combo : c))
      : [...appData.combos, combo];
    commitData({ ...appData, combos: nextCombos }, { field: 'combos' });
    showToast(`Plato "${combo.name}" guardado`);
  };

  const handleDeleteCombo = (combo: Combo) => {
    const previousData = appData;
    commitData(
      {
        ...appData,
        combos: appData.combos.filter((c) => c.id !== combo.id),
      },
      { field: 'combos' }
    );
    showToast(`Plato eliminado: ${combo.name}`, () =>
      commitData(previousData, { field: 'combos' })
    );
  };

  // --- Aisle order handlers ---
  const handleChangeAisleOrder = (nextOrder: CategoryId[]) => {
    commitData({ ...appData, aisleOrder: nextOrder }, { field: 'aisleOrder' });
  };

  const handleResetAisleOrder = () => {
    commitData({ ...appData, aisleOrder: undefined });
    showToast('Orden de pasillos restablecido');
  };

  // --- Compras handlers ---
  const hasOptionalYogurt = activeTrip.extras.some(
    (e) => e.ingredientId === 'cat-yogurt-griego'
  );

  const handleToggleShoppingCheck = (item: AggregatedShoppingItem) => {
    const previousData = appData;

    if (item.basicId && !item.checked) {
      const nextData = markHouseBasicPurchased(appData, activeTrip, item.basicId);
      commitData(nextData);
      showToast(`${item.name} comprado · OK en Básicos`, () => {
        commitData(previousData);
      });
      return;
    }

    const now = new Date().toISOString();
    const currentState = activeTrip.shoppingState[item.key];
    const nextChecked = !item.checked;
    const nextItemState = {
      ...currentState,
      checked: nextChecked,
      checkedQuantitySnapshot: nextChecked ? item.quantitySignature : undefined,
      checkedBy: nextChecked ? profile : undefined,
      checkedAt: nextChecked ? now : undefined,
      inHouseZero: nextChecked ? currentState?.inHouseZero : undefined,
      updatedAt: now,
    };

    const updatedTrip: Trip = {
      ...activeTrip,
      shoppingState: {
        ...activeTrip.shoppingState,
        [item.key]: nextItemState,
      },
      updatedAt: now,
    };
    handleUpdateTrip(updatedTrip);
  };

  const handleQuickEditShoppingItem = (
    itemKey: string,
    payload: QuickEditShoppingPayload
  ) => {
    const now = new Date().toISOString();
    const currentState = activeTrip.shoppingState[itemKey] ?? { checked: false };
    const targetItem = aggregatedItems.find((i) => i.key === itemKey);
    const wasInHouseZero = Boolean(currentState.inHouseZero);
    const nextInHouseZero =
      payload.inHouseZero !== undefined ? payload.inHouseZero : wasInHouseZero;

    let nextChecked = currentState.checked;
    let nextSnapshot = currentState.checkedQuantitySnapshot;
    let nextCheckedBy = currentState.checkedBy;
    let nextCheckedAt = currentState.checkedAt;

    if (!wasInHouseZero && nextInHouseZero) {
      nextChecked = true;
      nextSnapshot = targetItem?.quantitySignature ?? currentState.checkedQuantitySnapshot;
      nextCheckedBy = profile;
      nextCheckedAt = now;
    } else if (wasInHouseZero && !nextInHouseZero) {
      nextChecked = false;
      nextSnapshot = undefined;
      nextCheckedBy = undefined;
      nextCheckedAt = undefined;
    }

    const nextOverrideEst = payload.clearOverrideCheckoutPrice
      ? undefined
      : payload.overrideCheckoutPrice !== undefined
        ? payload.overrideCheckoutPrice
        : currentState.overrideCheckoutPrice;

    const updatedTrip: Trip = {
      ...activeTrip,
      shoppingState: {
        ...activeTrip.shoppingState,
        [itemKey]: {
          ...currentState,
          checked: nextChecked,
          checkedQuantitySnapshot: nextSnapshot,
          checkedBy: nextCheckedBy,
          checkedAt: nextCheckedAt,
          overrideAssignee: payload.assignee,
          overrideNote: payload.note,
          overrideQuantity: payload.overrideQuantity,
          overrideUnit: payload.overrideUnit,
          actualPrice: nextInHouseZero ? undefined : payload.actualPrice,
          inHouseZero: nextInHouseZero ? true : undefined,
          overrideCheckoutPrice: nextOverrideEst,
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
    handleUpdateTrip(updatedTrip);
    showToast('Ítem actualizado');
  };

  const handleToggleInHouseZero = (item: AggregatedShoppingItem) => {
    const now = new Date().toISOString();
    const currentState = activeTrip.shoppingState[item.key] ?? { checked: false };
    const nextInHouse = !Boolean(currentState.inHouseZero);

    const updatedTrip: Trip = {
      ...activeTrip,
      shoppingState: {
        ...activeTrip.shoppingState,
        [item.key]: {
          ...currentState,
          inHouseZero: nextInHouse ? true : undefined,
          checked: nextInHouse,
          checkedQuantitySnapshot: nextInHouse ? item.quantitySignature : undefined,
          checkedBy: nextInHouse ? profile : undefined,
          checkedAt: nextInHouse ? now : undefined,
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
    handleUpdateTrip(
      updatedTrip,
      nextInHouse
        ? `"${item.name}" marcado en casa · S/ 0`
        : `"${item.name}" vuelto a pendientes`,
      activeTrip
    );
  };

  const handleBatchSaveActualPrices = (
    updates: Record<string, number | undefined>
  ) => {
    const keys = Object.keys(updates);
    if (keys.length === 0) {
      showToast('Sin cambios de precios');
      return;
    }

    const now = new Date().toISOString();
    const nextShoppingState = { ...activeTrip.shoppingState };
    for (const key of keys) {
      const prev = nextShoppingState[key] ?? { checked: false };
      nextShoppingState[key] = {
        ...prev,
        actualPrice: updates[key],
        updatedAt: now,
      };
    }

    const updatedTrip: Trip = {
      ...activeTrip,
      shoppingState: nextShoppingState,
      updatedAt: now,
    };
    handleUpdateTrip(updatedTrip, 'Precios de boleta guardados', activeTrip);
  };

  const handleToggleOptionalYogurt = () => {
    const previousData = appData;
    const now = new Date().toISOString();

    if (hasOptionalYogurt) {
      const nextShoppingState = { ...activeTrip.shoppingState };
      delete nextShoppingState['id:cat-yogurt-griego'];
      const updatedTrip: Trip = {
        ...activeTrip,
        extras: activeTrip.extras.filter(
          (e) => e.ingredientId !== 'cat-yogurt-griego'
        ),
        shoppingState: nextShoppingState,
        updatedAt: now,
      };
      commitData(
        {
          ...appData,
          trips: appData.trips.map((t) =>
            t.id === updatedTrip.id ? updatedTrip : t
          ),
        },
        { field: 'trips' }
      );
      showToast('Yogurt griego quitado', () =>
        commitData(previousData, { field: 'trips' })
      );
      return;
    }

    const hasCatalogYogurt = appData.catalog.some(
      (c) => c.id === 'cat-yogurt-griego'
    );
    const nextCatalog = hasCatalogYogurt
      ? appData.catalog
      : [...appData.catalog, YOGURT_GRIEGO_CATALOG_ITEM];

    const updatedTrip: Trip = {
      ...activeTrip,
      extras: [
        ...activeTrip.extras,
        {
          id: 'ext-opt-yogurt-griego',
          ingredientId: 'cat-yogurt-griego',
          name: 'Yogurt griego natural chico',
          category: 'Lácteos y huevos',
          quantity: 1,
          unit: 'und',
          assignee: 'Sin asignar',
          note: 'Opcional D3 cena y D6',
        },
      ],
      shoppingEstimates: {
        ...activeTrip.shoppingEstimates,
        ...(YOGURT_GRIEGO_CATALOG_ITEM.defaultEstimate
          ? {
              'id:cat-yogurt-griego': {
                ...YOGURT_GRIEGO_CATALOG_ITEM.defaultEstimate,
              },
            }
          : {}),
      },
      updatedAt: now,
    };

    commitData({
      ...appData,
      catalog: nextCatalog,
      trips: appData.trips.map((t) =>
        t.id === updatedTrip.id ? updatedTrip : t
      ),
    });
    showToast('Yogurt griego agregado (+S/ 5.50)', () =>
      commitData(previousData)
    );
  };

  const handleAddQuickShoppingItems = (
    entries: IngredientEntry[],
    newCatalogItems?: CatalogItem[]
  ) => {
    if (entries.length === 0) return;
    let nextCatalog = appData.catalog;
    if (newCatalogItems && newCatalogItems.length > 0) {
      const map = new Map(appData.catalog.map((c) => [c.id, c]));
      for (const item of newCatalogItems) map.set(item.id, item);
      nextCatalog = [...map.values()];
    }
    const updatedTrip: Trip = {
      ...activeTrip,
      quickItems: [...activeTrip.quickItems, ...entries],
      updatedAt: new Date().toISOString(),
    };
    commitData({
      ...appData,
      catalog: nextCatalog,
      trips: appData.trips.map((t) => (t.id === updatedTrip.id ? updatedTrip : t)),
    });
    showToast(
      entries.length === 1
        ? `Agregado: ${entries[0].name}`
        : `${entries.length} ítems agregados a Compras`
    );
  };

  const handleAddQuickShoppingItem = (
    entry: IngredientEntry,
    newCatalogItem?: CatalogItem
  ) => {
    handleAddQuickShoppingItems(
      [entry],
      newCatalogItem ? [newCatalogItem] : undefined
    );
  };

  const handleDeleteQuickItem = (quickItemId: string, name: string) => {
    const previousData = appData;
    const updatedTrip: Trip = {
      ...activeTrip,
      quickItems: activeTrip.quickItems.filter((q) => q.id !== quickItemId),
      updatedAt: new Date().toISOString(),
    };
    commitData(
      {
        ...appData,
        trips: appData.trips.map((t) => (t.id === updatedTrip.id ? updatedTrip : t)),
      },
      { field: 'trips' }
    );
    showToast(`Quitado: ${name}`, () => commitData(previousData, { field: 'trips' }));
  };

  // --- Command Palette (⌘K) quick add helpers ---
  const handlePaletteAddToMeal = (
    dayDate: string,
    mealType: MealType,
    entry: IngredientEntry
  ) => {
    const updatedTrip: Trip = {
      ...activeTrip,
      days: activeTrip.days.map((day) =>
        day.date === dayDate
          ? {
              ...day,
              [mealType]: {
                ...day[mealType],
                ingredients: [...day[mealType].ingredients, entry],
              },
            }
          : day
      ),
      updatedAt: new Date().toISOString(),
    };
    handleUpdateTrip(
      updatedTrip,
      `Agregado a ${mealType}: ${entry.name}`,
      activeTrip
    );
  };

  const handlePaletteAddToExtras = (entry: IngredientEntry) => {
    const updatedTrip: Trip = {
      ...activeTrip,
      extras: [...activeTrip.extras, entry],
      updatedAt: new Date().toISOString(),
    };
    handleUpdateTrip(
      updatedTrip,
      `Agregado a Extras: ${entry.name}`,
      activeTrip
    );
  };

  const handleCopyWhatsAppGlobal = async () => {
    const text = formatShoppingListForWhatsApp(
      activeTrip.name,
      aggregatedItems,
      appData.aisleOrder
    );
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      showToast('Lista copiada para WhatsApp');
    } catch {
      showToast('No se pudo copiar automáticamente');
    }
  };

  const handleResetDemoData = () => {
    const fresh = createInitialAppData();
    commitData(fresh);
    setResetConfirmOpen(false);
    showToast('Datos de ejemplo restaurados');
  };

  const mainWidthClass =
    activeTab === 'viaje'
      ? 'max-w-md md:max-w-3xl lg:max-w-5xl'
      : 'max-w-md md:max-w-3xl';

  return (
    <div className="min-h-dvh bg-[#ECEAE4] text-[#1B1E1C]">
      <TopBar
        profile={profile}
        activeTab={activeTab}
        pendingCount={pendingCount}
        shoppingMode={shoppingMode}
        wakeLockActive={wakeLock.isActive}
        syncMode={adapter.mode}
        syncStatus={syncStatus}
        onSelectTab={setActiveTab}
        onToggleProfile={handleToggleProfile}
        onToggleShoppingMode={handleToggleShoppingMode}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main
        className={`mx-auto w-full px-3 pt-4 pb-24 md:px-5 md:pb-12 ${mainWidthClass}`}
      >
        {activeTab === 'viaje' && (
          <ViajeTab
            trips={appData.trips}
            activeTrip={activeTrip}
            catalog={appData.catalog}
            combos={appData.combos}
            shoppingMode={shoppingMode}
            onSelectTrip={handleSelectTrip}
            onCreateTrip={handleCreateTrip}
            onDuplicateTrip={handleDuplicateTrip}
            onDeleteTrip={handleDeleteTrip}
            onUpdateTrip={handleUpdateTrip}
            onAddCatalogItems={handleAddCatalogItems}
            onSaveCombo={handleSaveCombo}
            onOpenAiPlanner={() => setAiPlannerOpen(true)}
            onGoToCompras={() => setActiveTab('compras')}
          />
        )}

        {activeTab === 'compras' && (
          <ComprasTab
            tripName={activeTrip.name}
            items={aggregatedItems}
            catalog={appData.catalog}
            aisleOrder={appData.aisleOrder}
            daysCount={activeTrip.days.length}
            defaultDiners={activeTrip.defaultDiners}
            inHouseNotes={activeTrip.inHouseNotes}
            hasOptionalYogurt={hasOptionalYogurt}
            aisleOrderOpen={aisleOrderOpen}
            onOpenAisleOrder={setAisleOrderOpen}
            onChangeAisleOrder={handleChangeAisleOrder}
            onResetAisleOrder={handleResetAisleOrder}
            onToggleCheck={handleToggleShoppingCheck}
            onToggleInHouseZero={handleToggleInHouseZero}
            onToggleOptionalYogurt={handleToggleOptionalYogurt}
            onBatchSaveActualPrices={handleBatchSaveActualPrices}
            onQuickEditItem={handleQuickEditShoppingItem}
            onAddQuickItem={handleAddQuickShoppingItem}
            onAddQuickItems={handleAddQuickShoppingItems}
            onDeleteQuickItem={handleDeleteQuickItem}
            onNotify={(msg) => showToast(msg)}
          />
        )}

        {activeTab === 'base' && (
          <BaseTab
            basics={appData.basics}
            catalog={appData.catalog}
            combos={appData.combos}
            shoppingMode={shoppingMode}
            onToggleBasic={handleToggleBasic}
            onSaveBasic={handleSaveBasic}
            onDeleteBasic={handleDeleteBasic}
            onSaveCatalogItem={handleAddCatalogItem}
            onSaveCatalogItems={handleAddCatalogItems}
            onDeleteCatalogItem={handleDeleteCatalogItem}
            onSaveCombo={handleSaveCombo}
            onDeleteCombo={handleDeleteCombo}
            onGoToCompras={() => setActiveTab('compras')}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        pendingCount={pendingCount}
        onSelectTab={setActiveTab}
      />

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        activeTrip={activeTrip}
        catalog={appData.catalog}
        shoppingMode={shoppingMode}
        onSelectTab={setActiveTab}
        onToggleShoppingMode={handleToggleShoppingMode}
        onDuplicateTrip={() => handleDuplicateTrip(activeTrip)}
        onOpenAisleOrder={() => {
          setActiveTab('compras');
          setAisleOrderOpen(true);
        }}
        onOpenAiPlanner={() => setAiPlannerOpen(true)}
        onCopyWhatsApp={() => void handleCopyWhatsAppGlobal()}
        onQuickAddToMeal={handlePaletteAddToMeal}
        onQuickAddToExtras={handlePaletteAddToExtras}
        onQuickAddToCompras={handleAddQuickShoppingItem}
      />

      <AiMenuPlannerSheet
        open={aiPlannerOpen}
        activeTrip={activeTrip}
        catalog={appData.catalog}
        onApplyPlan={handleApplyAiMenuPlan}
        onOpenSettings={() => setSettingsOpen(true)}
        onClose={() => setAiPlannerOpen(false)}
      />

      <SettingsSheet
        open={settingsOpen}
        profile={profile}
        syncMode={adapter.mode}
        syncStatus={syncStatus}
        onSelectProfile={(p) => {
          handleSelectProfile(p);
          showToast(`Perfil activo: ${p}`);
        }}
        onLockPin={handleLockPin}
        onRequestReset={() => setResetConfirmOpen(true)}
        onClose={() => setSettingsOpen(false)}
      />

      <ConfirmModal
        open={resetConfirmOpen}
        title="¿Restaurar datos de ejemplo?"
        description="Se reemplazará el viaje, catálogo y básicos actuales por los datos iniciales de Menú Campo."
        confirmLabel="Restaurar"
        destructive
        onConfirm={handleResetDemoData}
        onCancel={() => setResetConfirmOpen(false)}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
