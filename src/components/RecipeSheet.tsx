import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Pencil,
} from 'lucide-react';
import type { IngredientEntry, MealRecipe } from '../types';
import { formatEntryQuantity } from '../utils/shoppingAggregator';
import { BottomSheet } from './BottomSheet';

interface RecipeSheetProps {
  open: boolean;
  mealKey: string;
  title: string;
  subtitle?: string;
  ingredients: IngredientEntry[];
  recipe?: MealRecipe;
  readOnly: boolean;
  onSaveRecipe: (recipe: MealRecipe | undefined) => void;
  onClose: () => void;
}

export function RecipeSheet({
  open,
  mealKey,
  title,
  subtitle,
  ingredients,
  recipe,
  readOnly,
  onSaveRecipe,
  onClose,
}: RecipeSheetProps) {
  const hasSteps = Boolean(recipe && recipe.steps.length > 0);
  const [editing, setEditing] = useState(false);
  const [tipsExpanded, setTipsExpanded] = useState(false);
  const [checkedStepsByMeal, setCheckedStepsByMeal] = useState<
    Record<string, Record<number, boolean>>
  >({});

  const [stepsText, setStepsText] = useState('');
  const [generalNoteInput, setGeneralNoteInput] = useState('');

  useEffect(() => {
    if (!open) return;
    const initialHasSteps = Boolean(recipe && recipe.steps.length > 0);
    setEditing(!initialHasSteps && !readOnly);
    setTipsExpanded(false);
    setStepsText(recipe?.steps.join('\n') ?? '');
    setGeneralNoteInput(recipe?.generalNote ?? '');
  }, [open, mealKey, readOnly, recipe]);

  const activeChecked = checkedStepsByMeal[mealKey] ?? {};

  const toggleStepDone = (idx: number) => {
    setCheckedStepsByMeal((prev) => {
      const current = prev[mealKey] ?? {};
      return {
        ...prev,
        [mealKey]: {
          ...current,
          [idx]: !current[idx],
        },
      };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedSteps = stepsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const cleanedNote = generalNoteInput.trim();

    if (cleanedSteps.length === 0 && !cleanedNote && !recipe?.tips) {
      onSaveRecipe(undefined);
    } else {
      onSaveRecipe({
        steps: cleanedSteps,
        ...(cleanedNote ? { generalNote: cleanedNote } : {}),
        ...(recipe?.tips ? { tips: recipe.tips } : {}),
      });
    }
    setEditing(false);
  };

  const footerContent = editing ? (
    <div className="flex gap-2">
      {hasSteps && (
        <button
          type="button"
          onClick={() => {
            setStepsText(recipe?.steps.join('\n') ?? '');
            setGeneralNoteInput(recipe?.generalNote ?? '');
            setEditing(false);
          }}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[#F4F2EC] px-4 text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
        >
          Cancelar
        </button>
      )}
      <button
        type="submit"
        form="recipe-edit-form"
        className="inline-flex min-h-[48px] flex-[2] items-center justify-center gap-2 rounded-xl bg-[#1E5631] px-4 text-sm font-semibold text-white active:bg-[#164225] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        Guardar receta
      </button>
    </div>
  ) : !readOnly ? (
    <button
      type="button"
      onClick={() => {
        setStepsText(recipe?.steps.join('\n') ?? '');
        setGeneralNoteInput(recipe?.generalNote ?? '');
        setEditing(true);
      }}
      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#F4F2EC] text-sm font-semibold text-[#1B1E1C] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
    >
      <Pencil className="h-4 w-4 text-[#1E5631]" aria-hidden="true" />
      Editar pasos
    </button>
  ) : undefined;

  return (
    <BottomSheet
      open={open}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={footerContent}
    >
      {editing ? (
        <form id="recipe-edit-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="recipe-general-note"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Nota previa <span className="font-normal text-[#575A55]">(opc.)</span>
            </label>
            <input
              id="recipe-general-note"
              type="text"
              maxLength={160}
              placeholder="Ej. Descongelar en refri 24 h antes..."
              value={generalNoteInput}
              onChange={(e) => setGeneralNoteInput(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-base text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>

          <div>
            <label
              htmlFor="recipe-steps-textarea"
              className="block text-sm font-semibold text-[#1B1E1C]"
            >
              Pasos de preparación
            </label>
            <p className="mt-0.5 text-xs text-[#575A55]">
              Escribe un paso por línea.
            </p>
            <textarea
              id="recipe-steps-textarea"
              rows={7}
              placeholder="1. Sazonar..."
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-base leading-relaxed text-[#1B1E1C] placeholder:text-[#575A55] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            />
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {recipe?.generalNote && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-[#F4F2EC] px-3.5 py-3 text-xs leading-relaxed text-[#575A55]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E5631]" aria-hidden="true" />
              <span>{recipe.generalNote}</span>
            </div>
          )}

          {ingredients.length > 0 && (
            <div className="rounded-2xl bg-[#F4F2EC] p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#575A55]">
                Ingredientes ({ingredients.length})
              </p>
              <ul className="mt-2 divide-y divide-black/[0.06]">
                {ingredients.map((ing) => {
                  const qty = formatEntryQuantity(ing.quantity, ing.unit);
                  return (
                    <li
                      key={ing.id}
                      className="flex items-baseline justify-between gap-2 py-1.5 text-xs"
                    >
                      <span className="font-medium text-[#1B1E1C]">
                        {ing.name}
                        {ing.note ? (
                          <span className="font-normal text-[#575A55]">
                            {' '}
                            ({ing.note})
                          </span>
                        ) : null}
                      </span>
                      {qty && (
                        <span className="shrink-0 font-semibold text-[#1E5631] tabular-nums">
                          {qty}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {hasSteps ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#575A55]">
                Paso a paso ({recipe!.steps.length}) · Toca para tachar
              </p>
              <ol className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
                {recipe!.steps.map((step, idx) => {
                  const done = Boolean(activeChecked[idx]);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() => toggleStepDone(idx)}
                        aria-pressed={done}
                        className="flex min-h-[50px] w-full items-start gap-3 px-3.5 py-3 text-left active:bg-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums transition ${
                            done
                              ? 'bg-[#1E5631] text-white'
                              : 'bg-[#F4F2EC] text-[#1B1E1C]'
                          }`}
                        >
                          {done ? (
                            <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span
                          className={`flex-1 text-[15px] leading-relaxed ${
                            done
                              ? 'text-[#575A55] line-through'
                              : 'text-[#1B1E1C]'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F4F2EC] px-4 py-6 text-center">
              <BookOpen className="mx-auto h-5 w-5 text-[#575A55]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-[#1B1E1C]">
                Sin pasos registrados aún
              </p>
              <p className="mt-1 text-xs text-[#575A55]">
                Puedes agregar pasos desde Editar.
              </p>
            </div>
          )}

          {recipe?.tips && recipe.tips.bullets.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-black/[0.06] bg-[#F4F2EC]">
              <button
                type="button"
                aria-expanded={tipsExpanded}
                onClick={() => setTipsExpanded((v) => !v)}
                className="flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E5631]"
              >
                <span className="text-xs font-bold uppercase tracking-wide text-[#1B1E1C]">
                  {recipe.tips.title}
                </span>
                {tipsExpanded ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[#575A55]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#575A55]" aria-hidden="true" />
                )}
              </button>

              {tipsExpanded && (
                <ul className="space-y-2.5 border-t border-black/[0.06] bg-white px-4 py-3 text-xs leading-relaxed text-[#575A55]">
                  {recipe.tips.bullets.map((bullet, bIdx) => {
                    const colonIdx = bullet.indexOf(':');
                    const hasHeading = colonIdx > 0 && colonIdx < 45;
                    return (
                      <li key={bIdx}>
                        {hasHeading ? (
                          <>
                            <span className="font-semibold text-[#1B1E1C]">
                              {bullet.slice(0, colonIdx + 1)}
                            </span>
                            {bullet.slice(colonIdx + 1)}
                          </>
                        ) : (
                          bullet
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
