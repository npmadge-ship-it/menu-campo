import { Leaf, Lock, Settings, ShoppingCart, Sun } from 'lucide-react';
import type { ProfileName } from '../types';

interface TopBarProps {
  profile: ProfileName;
  shoppingMode: boolean;
  wakeLockActive: boolean;
  onToggleProfile: () => void;
  onToggleShoppingMode: () => void;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  profile,
  shoppingMode,
  wakeLockActive,
  onToggleProfile,
  onToggleShoppingMode,
  onOpenCommandPalette,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-md items-center justify-between gap-1 px-2.5 py-1.5 md:max-w-2xl md:px-4">
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#3F5238] text-white">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="whitespace-nowrap text-[15px] font-bold tracking-tight text-stone-900">
            Menú Campo
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 md:gap-1.5">
          {/* Discreet ⌘K trigger visible only on desktop (md+) */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Abrir paleta rápida (⌘K)"
            title="Paleta rápida (⌘K)"
            className="hidden min-h-[44px] items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 md:inline-flex"
          >
            <span>Buscar</span>
            <kbd className="rounded border border-stone-300 bg-white px-1 py-0.5 text-[11px] font-bold text-stone-700">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleProfile}
            title="Cambiar perfil activo"
            aria-label={`Perfil actual: ${profile}. Toca para cambiar`}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-stone-200 bg-stone-50 px-2 text-xs font-semibold text-stone-800 active:bg-stone-200"
          >
            {profile}
          </button>

          <button
            type="button"
            onClick={onToggleShoppingMode}
            aria-pressed={shoppingMode}
            aria-label={
              shoppingMode ? 'Salir de Modo Compras' : 'Activar Modo Compras'
            }
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-xs font-semibold transition active:scale-95 ${
              shoppingMode
                ? 'bg-slate-900 text-white shadow-xs'
                : 'border border-[#C9D8C2] bg-[#EDF2EA] text-[#2F4029]'
            }`}
          >
            {shoppingMode ? (
              <>
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Compras</span>
                {wakeLockActive && (
                  <Sun
                    className="h-3.5 w-3.5 shrink-0 text-amber-300"
                    aria-label="Pantalla despierta activa"
                  />
                )}
              </>
            ) : (
              <>
                <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                <span>Compras</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir ajustes"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-700 hover:bg-stone-100 active:bg-stone-200"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {shoppingMode && (
        <div className="border-t border-slate-800 bg-slate-900 text-white">
          <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-3 py-1.5 text-xs md:max-w-2xl md:px-4">
            <span className="flex items-center gap-1.5 font-medium">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>Modo Compras activo</span>
              {wakeLockActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                  <Sun className="h-3 w-3" />
                  Pantalla activa
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={onToggleShoppingMode}
              className="min-h-[32px] rounded-lg bg-white/15 px-2.5 py-1 font-semibold text-white active:bg-white/25"
            >
              Salir
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
