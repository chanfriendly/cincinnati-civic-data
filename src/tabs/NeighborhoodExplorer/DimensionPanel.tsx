import { useTranslation } from 'react-i18next';
import type { Dimension, DimensionId } from '../../types';
import { C } from '../../components/ui/DesignAtoms';
import { DIMENSION_BY_ID, type MethodContext } from './dimensions';

export type DimensionStatus = 'loading' | 'ok' | 'error';

interface Props {
  dimensions: Dimension[];
  status: Record<DimensionId, DimensionStatus>;
  methodContext: MethodContext;
  onToggle: (id: DimensionId) => void;
  onWeightChange: (id: DimensionId, weight: number) => void;
  onIncomeSubChange: (sub: 'higher' | 'lower') => void;
}

export default function DimensionPanel({ dimensions, status, methodContext, onToggle, onWeightChange, onIncomeSubChange }: Props) {
  const { t } = useTranslation();

  return (
    <div className="rounded-md p-5" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
      <h2 className="text-xl font-semibold" style={{ color: C.riverDeep }}>What matters to you?</h2>
      <p className="text-[13px] mt-1 mb-4" style={{ color: C.muted }}>
        Turn on the measures you care about. Stars set how much each one counts.
      </p>

      <ul className="space-y-4">
        {dimensions.map((dim) => {
          const def = DIMENSION_BY_ID.get(dim.id)!;
          const label = t(def.labelKey, def.label);
          const st = status[dim.id];
          const inputId = `explorer-dim-${dim.id}`;
          return (
            <li key={dim.id} className="pb-4 last:pb-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
              <div className="flex items-start gap-3">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={dim.enabled}
                  disabled={st === 'error'}
                  onChange={() => onToggle(dim.id)}
                  className="w-4 h-4 mt-0.5 rounded cursor-pointer"
                  aria-describedby={`${inputId}-desc`}
                />
                <div className="flex-1">
                  <label htmlFor={inputId} className="font-semibold text-[15px] cursor-pointer" style={{ color: C.riverDeep }}>
                    {label}
                  </label>
                  {st === 'loading' && <span className="ml-2 text-[13px]" style={{ color: C.muted }}>loading…</span>}
                  {st === 'error' && <span className="ml-2 text-[13px]" style={{ color: C.brick }}>could not load right now</span>}
                  <p id={`${inputId}-desc`} className="text-[13px] mt-0.5" style={{ color: C.muted }}>
                    {t(def.descriptionKey, def.description)}
                  </p>
                </div>
              </div>

              {dim.enabled && (
                <div className="mt-3 ml-7 space-y-3">
                  {dim.id === 'income' && (
                    <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
                      <legend className="sr-only">Which incomes score higher</legend>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="explorer-income" checked={dim.incomeSub !== 'lower'} onChange={() => onIncomeSubChange('higher')} />
                        Higher incomes score higher
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="explorer-income" checked={dim.incomeSub === 'lower'} onChange={() => onIncomeSubChange('lower')} />
                        Lower incomes score higher
                      </label>
                    </fieldset>
                  )}

                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold" style={{ color: C.ink }} id={`${inputId}-weight`}>Weight</span>
                    <div className="flex gap-0.5" role="group" aria-labelledby={`${inputId}-weight`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          onClick={() => onWeightChange(dim.id, star)}
                          className="text-lg leading-none px-0.5"
                          style={{ color: star <= dim.weight ? C.ochre : C.rule }}
                          aria-label={`${label}: weight ${star} of 5`}
                          aria-pressed={star === dim.weight}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>

                  <details>
                    <summary className="text-[13px] cursor-pointer select-none hover:underline" style={{ color: C.river }}>
                      How is this measured?
                    </summary>
                    <p className="mt-1 text-[13px] leading-relaxed" style={{ color: C.muted }}>
                      {def.methodology(methodContext)}
                    </p>
                  </details>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
