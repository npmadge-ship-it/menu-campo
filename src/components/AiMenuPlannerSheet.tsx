import { useEffect, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Mic,
  Pencil,
  Send,
} from 'lucide-react';
import type { CatalogItem, Trip } from '../types';
import {
  AiPlannerError,
  generateMenuPlanFromText,
  getGeminiApiKey,
  type AiPlanApplyMode,
  type MappedAiPlan,
} from '../services/aiMenuPlanner';
import { formatDayHeading } from '../utils/dateUtils';
import { BottomSheet } from './BottomSheet';

interface AiMenuPlannerSheetProps {
  open: boolean;
  activeTrip: Trip;
  catalog: CatalogItem[];
  onApplyPlan: (mapped: MappedAiPlan, mode: AiPlanApplyMode) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

export function AiMenuPlannerSheet({
  open,
  activeTrip,
  catalog,
  onApplyPlan,
  onOpenSettings,
  onClose,
}: AiMenuPlannerSheetProps) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<AiPlanApplyMode>('append');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<MappedAiPlan | null>(null);
  const [hasKey, setHasKey] = useState(false);

  useEffect(() => {
    if (!open) return;
    setHasKey(Boolean(getGeminiApiKey()));
    setError(null);
    setPreview(null);
    setLoading(false);
  }, [open]);

  const handleGenerate = async () => {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      setHasKey(false);
      return;
    }
    if (!text.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const mapped = await generateMenuPlanFromText({
        text,
        apiKey,
        catalog,
        existingTrip: activeTrip,
        mode,
      });
      setPreview(mapped);
    } catch (err) {
      if (err instanceof AiPlannerError) {
        setError(err.message);
      } else {
        setError('Ocurrió un problema inesperado al planear el menú.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmApply = () => {
    if (!preview) return;
    onApplyPlan(preview, mode);
    setText('');
    setPreview(null);
    onClose();
  };

  const footer = !hasKey ? (
    <button
      type="button"
      onClick={() => {
        onClose();
        onOpenSettings();
      }}
      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0051D5] px-4 text-sm font-semibold text-white active:bg-[#0040AD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
    >
      <KeyRound className="h-4 w-4" aria-hidden="true" />
      Configurar clave gratis
    </button>
  ) : preview ? (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={handleConfirmApply}
        className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0051D5] px-4 text-sm font-semibold text-white active:bg-[#0040AD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
      >
        {mode === 'append' ? 'Agregar al viaje' : 'Reemplazar viaje actual'}
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setPreview(null)}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F5F5F7] px-3 text-sm font-semibold text-[#111111] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
        >
          <Pencil className="h-4 w-4 text-[#636366]" aria-hidden="true" />
          Editar texto
        </button>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#F5F5F7] px-3 text-sm font-semibold text-[#636366] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
        >
          Cancelar
        </button>
      </div>
    </div>
  ) : (
    <button
      type="button"
      disabled={!text.trim() || loading}
      onClick={() => void handleGenerate()}
      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0051D5] px-4 text-sm font-semibold text-white active:bg-[#0040AD] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Send className="h-4 w-4" aria-hidden="true" />
      )}
      {loading ? 'Armando borrador...' : 'Generar vista previa'}
    </button>
  );

  return (
    <BottomSheet
      open={open}
      title="Planear con texto"
      subtitle={`${activeTrip.name} · ${activeTrip.defaultDiners} personas`}
      onClose={onClose}
      footer={footer}
    >
      {!hasKey ? (
        <div className="space-y-3 py-2">
          <p className="text-sm leading-relaxed text-[#111111]">
            Escribe o dicta tus ideas de comidas en lenguaje natural y convierte todo en días e ingredientes listos para Compras.
          </p>
          <p className="text-xs leading-relaxed text-[#636366]">
            Para usarlo necesitas pegar tu clave gratuita de Google AI Studio en Ajustes. Se guarda únicamente en este dispositivo.
          </p>
        </div>
      ) : preview ? (
        <div className="space-y-4">
          {/* Summary counts */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F5F5F7] p-3 text-center">
            <div>
              <p className="text-lg font-bold text-[#111111] tabular-nums">
                {preview.days.length}
              </p>
              <p className="text-xs font-medium text-[#636366]">Días</p>
            </div>
            <div>
              <p className="text-lg font-bold text-[#111111] tabular-nums">
                {preview.totalMeals}
              </p>
              <p className="text-xs font-medium text-[#636366]">Turnos</p>
            </div>
            <div>
              <p className="text-lg font-bold text-[#0051D5] tabular-nums">
                {preview.totalIngredients}
              </p>
              <p className="text-xs font-medium text-[#636366]">Ingredientes</p>
            </div>
          </div>

          {preview.newCatalogItems.length > 0 && (
            <p className="text-xs text-[#636366]">
              Se agregarán {preview.newCatalogItems.length} ingredientes nuevos al catálogo:{' '}
              <strong className="text-[#111111]">
                {preview.newCatalogItems.map((c) => c.name).join(', ')}
              </strong>
            </p>
          )}

          {/* Day-by-day preview */}
          <div className="space-y-3">
            {preview.days.map((day) => (
              <div
                key={day.date}
                className="rounded-2xl border border-black/[0.05] bg-[#F5F5F7]/70 p-3"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-[#636366]">
                  {formatDayHeading(day.date)}
                </p>
                <div className="mt-1.5 space-y-1.5 text-sm">
                  {day.almuerzo.enabled && (
                    <div>
                      <span className="font-semibold text-[#111111]">
                        Almuerzo:
                      </span>{' '}
                      <span className="text-[#111111]">
                        {day.almuerzo.tag || 'Sin título'}
                      </span>{' '}
                      <span className="text-xs text-[#636366] tabular-nums">
                        ({day.almuerzo.ingredients.length} ing.)
                      </span>
                    </div>
                  )}
                  {day.cena.enabled && (
                    <div>
                      <span className="font-semibold text-[#111111]">
                        Cena:
                      </span>{' '}
                      <span className="text-[#111111]">
                        {day.cena.tag || 'Sin título'}
                      </span>{' '}
                      <span className="text-xs text-[#636366] tabular-nums">
                        ({day.cena.ingredients.length} ing.)
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {preview.extras.length > 0 && (
              <div className="rounded-2xl border border-black/[0.05] bg-[#F5F5F7]/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#636366]">
                  Extras ({preview.extras.length})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#111111]">
                  {preview.extras.map((e) => e.name).join(' · ')}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 2-mode selector (chosen strictly by user in UI) */}
          <div
            role="radiogroup"
            aria-label="Modo de aplicación"
            className="grid grid-cols-2 gap-1 rounded-xl bg-[#F5F5F7] p-1"
          >
            {(
              [
                { id: 'append', label: 'Agregar al viaje' },
                { id: 'replace', label: 'Reemplazar viaje actual' },
              ] as { id: AiPlanApplyMode; label: string }[]
            ).map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMode(opt.id)}
                  className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] ${
                    active
                      ? 'bg-white text-[#111111] shadow-2xs'
                      : 'text-[#636366]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="ai-planner-textarea"
              className="flex items-center justify-between text-sm font-semibold text-[#111111]"
            >
              <span>Describe tus comidas</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#636366]">
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                Apto para dictado
              </span>
            </label>
            <textarea
              id="ai-planner-textarea"
              rows={5}
              placeholder='Ej. "Viernes noche pasta con carne molida. Sábado almuerzo parrilla de bife y chorizos con choclo y palta, cena sobras. Extras: 2 vinos, hielo y carbón."'
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="mt-1.5 w-full resize-none rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-base text-[#111111] placeholder:text-[#636366] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
