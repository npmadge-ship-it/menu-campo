import { ListChecks, Lock, Settings, Sun } from 'lucide-react';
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
    <header className="sticky top-0 z-30 border-b border-[#E5E5EA] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-md items-center justify-between gap-1 px-3 py-1.5 md:max-w-2xl md:px-4">
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0051D5] text-white">
            <ListChecks className="h-4 w-4" />
          </div>
          <span className="whitespace-nowrap text-[16px] font-bold tracking-tight text-[#1C1C1E]">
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
            className="hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-[#F2F2F7] px-2.5 text-xs font-semibold text-[#3A3A3C] hover:bg-[#E5E5EA] md:inline-flex"
          >
            <span>Buscar</span>
            <kbd className="rounded border border-[#D1D1D6] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#3A3A3C]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleProfile}
            title="Cambiar perfil activo"
            aria-label={`Perfil actual: ${profile}. Toca para cambiar`}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#F2F2F7] px-2.5 text-xs font-semibold text-[#1C1C1E] active:bg-[#E5E5EA]"
          >
            {profile}
          </button>

          <button
            type="button"
            onClick={onToggleShoppingMode}
            aria-pressed={shoppingMode}
            aria-label={
              shoppingMode ? 'Salir de Modo Súper' : 'Activar Modo Súper'
            }
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition active:scale-95 ${
              shoppingMode
                ? 'bg-[#0051D5] text-white shadow-xs'
                : 'border border-[#007AFF]/30 bg-[#007AFF]/10 text-[#0051D5]'
            }`}
          >
            {wakeLockActive && shoppingMode ? (
              <Sun className="h-3.5 w-3.5 shrink-0 text-amber-200" aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Súper</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir ajustes"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#3A3A3C] hover:bg-[#F2F2F7] active:bg-[#E5E5EA]"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {shoppingMode && (
        <div className="border-t border-[#0051D5]/20 bg-[#0051D5] text-white">
          <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-3 py-1.5 text-xs md:max-w-2xl md:px-4">
            <span className="flex items-center gap-1.5 font-medium">
              <Lock className="h-3.5 w-3.5 shrink-0 text-white/90" />
              <span>Modo Súper · Menú protegido</span>
              {wakeLockActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white">
                  <Sun className="h-3 w-3" />
                  Pantalla activa
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={onToggleShoppingMode}
              className="min-h-[32px] rounded-lg bg-white/20 px-2.5 py-1 font-semibold text-white active:bg-white/30"
            >
              Salir
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
