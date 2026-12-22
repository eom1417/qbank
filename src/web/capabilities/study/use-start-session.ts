import { useNavigate } from 'react-router';
import { useAction } from '../../platform/forms/use-submit.js';
import { startExam, startStudy } from './api.js';
import { timingOf } from './ExamOptions.js';
import type { useStudySetup } from './use-study-setup.js';

type Setup = ReturnType<typeof useStudySetup>;

/**
 * Starts the chosen session and opens it: the Tutor screen, or the exam. `size` is how many
 * questions it holds (the new setup starts with what is available when that is fewer).
 */
export function useStartSession(setup: Setup, size = setup.size) {
  const navigate = useNavigate();
  return useAction(async () => {
    const scope = setup.scope;
    if (scope === null) return;
    if (setup.mode === 'exam') {
      const exam = await startExam(scope, setup.kind, size, timingOf(setup.timing, setup.amount));
      return void navigate(`/exam/sessions/${exam.id}`);
    }
    const session = await startStudy(scope, setup.kind, size, setup.shares);
    void navigate(`/study/sessions/${session.id}`);
  });
}
