import { useNavigate } from 'react-router';
import { startStudy } from '../../../capabilities/study/api.js';
import { useAction } from '../../../platform/forms/use-submit.js';

/** Most questions one session asks. */
const SESSION_MAX = 200;

/** Starts a session on the shared bank, or on one of its questions; the server keeps the scope. */
export function useSharedStudy(bankId: string) {
  const navigate = useNavigate();
  return useAction(async (questionIds: string[] | null, size: number) => {
    const scope = { bankIds: [bankId], ...(questionIds ? { questionIds } : {}) };
    const session = await startStudy(scope, 'random', Math.min(size, SESSION_MAX));
    void navigate(`/study/sessions/${session.id}`);
  });
}
