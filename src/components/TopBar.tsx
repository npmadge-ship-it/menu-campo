import { useMemo } from 'react';
import { ChevronDown, Lock, Settings, Sun } from 'lucide-react';
import type { ActiveTab, ProfileName, SyncMode, SyncStatus } from '../types';

interface TopBarProps {
  profile: ProfileName;
  activeTab: ActiveTab;
  pendingCount: number;
  shoppingMode: boolean;
  wakeLockActive: boolean;
  syncMode: SyncMode;
  syncStatus: SyncStatus;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleProfile: () => void;
  onToggleShoppingMode: () => void;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
}

function detectMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return true;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function TopBar({
  profile,
  activeTab,
  pendingCount,
  shoppingMode,
  wakeLockActive,
  syncMode,
  syncStatus,
  onSelectTab,
  onToggleProfile,
  onToggleShoppingMode,
  onOpenCommandPalette,
  onOpenSettings,
}: TopBarProps) {
  const isMac = useMemo(() => detectMacPlatform(), []);
  const shortcutLabel = isMac ? '⌘K' : 'Ctrl K';

  const desktopTabs: Array<{ id: ActiveTab; label: string; badge?: number }> = [
    { id: 'viaje', label: 'Viaje' },
    {
      id: 'compras',
      label: 'Compras',
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'base', label: 'Base' },
  ];

  return (
    <header className="sticky top-0 z-30 h-12 border-b border-[#164225] bg-[#1E5631] text-white shadow-xs">
      <div className="mx-auto flex h-full max-w-md items-center justify-between gap-2 px-3 md:max-w-3xl md:px-5 lg:max-w-5xl">
        {/* Left: Compact profile switcher + subtle sync dot if Firebase active */}
        <div className="flex min-w-0 shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleProfile}
            title="Cambiar perfil activo"
            aria-label={`Perfil actual: ${profile}. Toca para cambiar`}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-[15px] font-semibold text-white hover:bg-white/12 active:bg-white/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E5631]"
          >
            <span>{profile}</span>
            <ChevronDown className="h-3.5 w-3.5 text-white/80" aria-hidden="true" />
          </button>

          {syncMode === 'firebase' && (
            <span
              title={
                syncStatus === 'offline'
                  ? 'Sin conexión (cambios en cola)'
                  : syncStatus === 'error'
                    ? 'Error de sincronización'
                    : 'Sincronizado en tiempo real'
              }
              aria-label={
                syncStatus === 'offline'
                  ? 'Sin conexión'
                  : syncStatus === 'error'
                    ? 'Error de sincronización'
                    : 'Sincronizado'
              }
              className={`h-2 w-2 shrink-0 rounded-full ${
                syncStatus === 'offline'
                  ? 'bg-[#FBBF24]'
                  : syncStatus === 'error'
                    ? 'bg-[#FCA5A5]'
                    : 'bg-[#86EFAC]'
              }`}
            />
          )}
        </div>

        {/* Center (md+ desktop only): Clean 3-tab navigation replacing bottom nav */}
        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-1 md:flex"
        >
          {desktopTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E5631] ${
                  active
                    ? 'bg-white/18 text-white'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-[#1E5631] tabular-nums">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: ⌘K / Ctrl K (md+), Súper mode toggle, Settings */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label={`Abrir paleta rápida (${shortcutLabel})`}
            title={`Paleta rápida (${shortcutLabel})`}
            className="hidden min-h-[38px] items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E5631] md:inline-flex"
          >
            <kbd className="rounded-md border border-white/25 bg-white/12 px-1.5 py-0.5 text-[11px] font-semibold text-white">
              {shortcutLabel}
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleShoppingMode}
            aria-pressed={shoppingMode}
            aria-label={
              shoppingMode
                ? wakeLockActive
                  ? 'Modo Súper activo con pantalla despierta. Toca para salir'
                  : 'Modo Súper activo. Toca para salir'
                : 'Activar Modo Súper'
            }
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E5631] ${
              shoppingMode
                ? 'bg-white text-[#1E5631] shadow-2xs'
                : 'text-white/90 hover:bg-white/12 hover:text-white'
            }`}
          >
            {shoppingMode && wakeLockActive ? (
              <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>Súper</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir ajustes"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-white/90 hover:bg-white/12 hover:text-white active:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E5631]"
          >
            <Settings className="h-[19px] w-[19px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
