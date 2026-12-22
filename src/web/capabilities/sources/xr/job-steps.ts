import type { ImportResponse, StepReport } from '../../../../contracts/sources.js';
import type { Step, StepState } from '../../../design-system/components/xr/core/Steps.js';
import { fill } from '../../../platform/i18n/fill.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import { jobSteps } from './job-view.js';

type T = (key: MessageKey) => string;

export const stepName = (step: StepReport['step'], t: T) => t(`xr.imp.step.${step}`);

const stateWord = (state: StepState, t: T) => t(`xr.imp.state.${state}`);

/** The server's steps in its order: the pages read, and how far the running one is. */
export function stepList(job: ImportResponse, t: T): Step[] {
  return jobSteps(job).map((s) => ({
    id: s.id,
    label: stepName(s.id, t),
    state: s.state,
    stateLabel: stateWord(s.state, t),
    detail:
      s.total > 0 && (s.id === 'read' ? s.state !== 'todo' : s.state === 'now')
        ? fill(t(s.id === 'read' ? 'xr.imp.step.pages' : 'xr.imp.step.count'), {
            done: s.done,
            total: s.total,
          })
        : undefined,
  }));
}
