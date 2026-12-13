import { Cloud, CloudOff, HardDrive, Lock, RotateCcw, User } from 'lucide-react';
import type { ProfileName, SyncMode, SyncStatus } from '../types';
import { BottomSheet } from './BottomSheet';

interface SettingsSheetProps {
  open: boolean;
  profile: ProfileName;
  syncMode: SyncMode;
  syncStatus: SyncStatus;
  onSelectProfile: (profile: ProfileName) => void;
  onLockPin: () => void;
  onRequestReset: () => void;
  onClose: () => void;
}

export function SettingsSheet({
  open,
  profile,
  syncMode,
  syncStatus,
  onSelectProfile,
  onLockPin,
  onRequestReset,
  onClose,
}: SettingsSheetProps) {
  const statusMeta = (() => {
    if (syncMode === 'local') {
      return {
        label: 'Modo local (sin sync)',
        description:
          'Los cambios se guardan solo en este celular. Para sincronizar en tiempo real entre Nicolás y Carmina, sigue la guía SETUP_SYNC.md.',
        badgeClass: 'bg-stone-100 text-stone-700 border-stone-300',
        icon: <HardDrive className="h-4 w-4" />,
      };
    }
    if (syncStatus === 'offline') {
      return {
        label: 'Sin señal (cola offline activa)',
        description:
          'Puedes seguir tachando y editando. Todo se sincronizará al recuperar señal.',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
        icon: <CloudOff className="h-4 w-4" />,
      };
    }
    if (syncStatus === 'error') {
      return {
        label: 'Error de sync (respaldo local)',
        description:
          'Revisa las reglas de Firestore o las variables VITE_FIREBASE_* en SETUP_SYNC.md.',
        badgeClass: 'bg-red-50 text-red-800 border-red-200',
        icon: <CloudOff className="h-4 w-4" />,
      };
    }
    return {
      label: syncStatus === 'connecting' ? 'Conectando...' : 'Sync en tiempo real activo',
      description: 'Conectado a Firebase Firestore con caché offline habilitada.',
      badgeClass: 'bg-[#EDF2EA] text-[#2F4029] border-[#C9D8C2]',
      icon: <Cloud className="h-4 w-4" />,
    };
  })();

  return (
    <BottomSheet open={open} title="Ajustes" onClose={onClose}>
      <div className="space-y-4">
        {/* Sync Status */}
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-stone-600">
              Sincronización
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
            >
              {statusMeta.icon}
              {statusMeta.label}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-stone-600">
            {statusMeta.description}
          </p>
        </div>

        {/* Profile */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-600">
            Perfil en este dispositivo
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['Nicolás', 'Carmina'] as ProfileName[]).map((name) => {
              const active = profile === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSelectProfile(name)}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${
                    active
                      ? 'border-[#3F5238] bg-[#3F5238] text-white'
                      : 'border-stone-200 bg-white text-stone-800'
                  }`}
                >
                  <User className="h-4 w-4" />
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 border-t border-stone-200 pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLockPin();
            }}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 active:bg-stone-100"
          >
            <Lock className="h-4 w-4" />
            Bloquear con PIN ahora
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestReset();
            }}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-800 active:bg-red-100"
          >
            <RotateCcw className="h-4 w-4" />
            Restaurar datos de ejemplo
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
