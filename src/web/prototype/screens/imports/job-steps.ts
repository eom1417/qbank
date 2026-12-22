import type { Step, StepState } from '../../../design-system/components/xr/core/Steps.js';
import type { L } from '../../l10n.js';
import { CAPABILITIES, STAGES, type ImportJob, type Stage } from '../../sim/data-imports.js';
import type { JobView } from '../../sim/import-actions.js';

export function stageName(stage: Stage, l: L) {
  const names: Record<Stage, string> = {
    map: l('Map', 'تخطيط'),
    read: l('Read', 'قراءة'),
    detect: l('Detect', 'اكتشاف'),
    link: l('Link', 'ربط'),
    check: l('Check', 'فحص'),
    save: l('Save', 'حفظ'),
  };
  return names[stage];
}

function stateWord(state: StepState, l: L) {
  const words: Record<StepState, string> = {
    done: l('done', 'منجز'),
    now: l('running', 'جارٍ'),
    todo: l('waiting', 'بالانتظار'),
    failed: l('failed', 'فشل'),
    off: l('off', 'متوقف'),
  };
  return words[state];
}

function stateOf(stage: Stage, view: JobView): StepState {
  if (view.status === 'done' || view.status === 'partial') return 'done';
  const at = view.stage ? STAGES.indexOf(view.stage) : 0;
  const i = STAGES.indexOf(stage);
  if (i < at) return 'done';
  if (i > at) return 'todo';
  if (view.status === 'failed') return 'failed';
  return view.status === 'running' ? 'now' : 'todo';
}

/** The fixed stages, then each optional AI capability as its own row (DEC-45). */
export function jobSteps(
  job: ImportJob,
  view: JobView,
  l: L,
  capabilityName: (c: string) => string,
): Step[] {
  const steps: Step[] = STAGES.map((stage) => {
    const state = stateOf(stage, view);
    const detail =
      stage === 'read' && state !== 'todo'
        ? l(
            `${view.pagesDone} of ${job.pagesTotal} pages`,
            `${view.pagesDone} من ${job.pagesTotal} صفحة`,
          )
        : undefined;
    return {
      id: stage,
      label: stageName(stage, l),
      state,
      stateLabel: stateWord(state, l),
      detail,
    };
  });
  const caps = CAPABILITIES.filter((c) => job.capabilities.includes(c)).map((c) => ({
    id: c,
    label: capabilityName(c),
    state: (view.status === 'done' || view.status === 'partial' ? 'done' : 'todo') as StepState,
    stateLabel: '',
    detail: l('Optional · chosen for this import', 'اختياري · مختار لهذا الاستيراد'),
  }));
  return [...steps, ...caps.map((c) => ({ ...c, stateLabel: stateWord(c.state, l) }))];
}
