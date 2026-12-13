import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  ExternalLink,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
  User,
} from 'lucide-react';
import type { ProfileName, SyncMode, SyncStatus } from '../types';
import {
  clearGeminiApiKey,
  getGeminiApiKey,
  setGeminiApiKey,
  testGeminiApiKey,
  type GeminiKeyTestResult,
} from '../services/aiMenuPlanner';
import { BottomSheet } from './BottomSheet';

interface SettingsSheetProps {
  open: boolean;
  profile: ProfileName;
  syncMode: SyncMode;
  syncStatus: SyncStatus;
  onSelectProfile: (profile: ProfileName) => void;
  onLockPin: () => void;
  onRequestReset: () => void;
  onGeminiKeyChanged?: () => void;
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
  onGeminiKeyChanged,
  onClose,
}: SettingsSheetProps) {
  const [geminiKey, setGeminiKeyState] = useState('');
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<GeminiKeyTestResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setGeminiKeyState(getGeminiApiKey());
    setTestResult(null);
  }, [open]);

  const statusMeta = (() => {
    if (syncMode === 'local') {
      return {
        label: 'Modo local (sin sync)',
        description:
          'Los cambios se guardan solo en este dispositivo. Cuando actives la sincronización en la nube, Nicolás y Carmina verán los cambios al instante.',
        badgeClass: 'bg-[#F4F2EC] text-[#1B1E1C]',
        icon: <HardDrive className="h-4 w-4 text-[#575A55]" aria-hidden="true" />,
      };
    }
    if (syncStatus === 'offline') {
      return {
        label: 'Sin señal (cola offline activa)',
        description:
          'Puedes seguir tachando y editando. Todo se fusionará automáticamente al recuperar señal.',
        badgeClass: 'bg-amber-50 text-[#9A3412]',
        icon: <CloudOff className="h-4 w-4 text-[#D97706]" aria-hidden="true" />,
      };
    }
    if (syncStatus === 'error') {
      return {
        label: 'Error de sync (respaldo local)',
        description:
          'No se pudo conectar con la nube. Tus cambios siguen guardados de forma segura en este dispositivo.',
        badgeClass: 'bg-red-50 text-red-700',
        icon: <CloudOff className="h-4 w-4 text-red-700" aria-hidden="true" />,
      };
    }
    return {
      label: syncStatus === 'connecting' ? 'Conectando...' : 'Sync en tiempo real activo',
      description: 'Conectado en tiempo real con caché offline habilitada.',
      badgeClass: 'bg-[#1E5631]/10 text-[#1E5631]',
      icon: <Cloud className="h-4 w-4 text-[#1E5631]" aria-hidden="true" />,
    };
  })();

  const handleSaveKeyInput = (value: string) => {
    setGeminiKeyState(value);
    setGeminiApiKey(value);
    setTestResult(null);
    onGeminiKeyChanged?.();
  };

  const handleTestKey = async () => {
    const clean = geminiKey.trim();
    setGeminiApiKey(clean);
    onGeminiKeyChanged?.();
    setTestingKey(true);
    setTestResult(null);
    const result = await testGeminiApiKey(clean);
    setTestingKey(false);
    setTestResult(result);
  };

  const handleClearKey = () => {
    clearGeminiApiKey();
    setGeminiKeyState('');
    setTestResult(null);
    onGeminiKeyChanged?.();
  };

  return (
    <BottomSheet open={open} title="Ajustes" onClose={onClose}>
      <div className="space-y-5">
        {/* Sync Status */}
        <section className="rounded-2xl bg-[#F4F2EC] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#575A55]">
              Sincronización
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
            >
              {statusMeta.icon}
              {statusMeta.label}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#575A55]">
            {statusMeta.description}
          </p>
        </section>

        {/* Asistente de menú (Gemini) */}
        <section className="space-y-2.5 rounded-2xl bg-[#F4F2EC] p-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="gemini-api-key-input"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#575A55]"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Asistente de menú (Gemini)
            </label>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#1E5631] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              Obtener clave gratis
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>

          <input
            id="gemini-api-key-input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="Pega tu clave de Google AI Studio..."
            value={geminiKey}
            onChange={(e) => handleSaveKeyInput(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
          />

          <p className="text-xs leading-relaxed text-[#575A55]">
            Se guarda solo en este dispositivo (cada uno la pega una vez). Nunca se sube a la nube.
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!geminiKey.trim() || testingKey}
              onClick={() => void handleTestKey()}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1E5631] px-3 text-xs font-semibold text-white active:bg-[#164225] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              {testingKey ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              {testingKey ? 'Probando...' : 'Probar'}
            </button>

            <button
              type="button"
              disabled={!geminiKey.trim()}
              onClick={handleClearKey}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-[#1B1E1C] active:bg-black/5 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              <Trash2 className="h-4 w-4 text-[#575A55]" aria-hidden="true" />
              Borrar clave
            </button>
          </div>

          {testResult && (
            <p
              role="status"
              className={`rounded-xl px-3 py-2 text-xs font-medium ${
                testResult.status === 'valid'
                  ? 'bg-emerald-50 text-emerald-800'
                  : testResult.status === 'rate_limited'
                    ? 'bg-amber-50 text-[#9A3412]'
                    : 'bg-red-50 text-red-700'
              }`}
            >
              {testResult.status === 'valid'
                ? 'Clave válida y lista para usar con Gemini.'
                : testResult.message}
            </p>
          )}
        </section>

        {/* Profile */}
        <section>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#575A55]">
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
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2 ${
                    active
                      ? 'bg-[#1E5631] text-white'
                      : 'bg-[#F4F2EC] text-[#1B1E1C] active:bg-black/10'
                  }`}
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  {name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-col gap-2 border-t border-black/[0.06] pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLockPin();
            }}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#F4F2EC] px-4 text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <Lock className="h-4 w-4 text-[#575A55]" aria-hidden="true" />
            Bloquear con PIN ahora
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestReset();
            }}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-semibold text-red-700 active:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Restaurar menú de ejemplo
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
