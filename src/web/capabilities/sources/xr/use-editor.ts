import { useCallback, useState } from 'react';
import type { QuestionResponse } from '../../../../contracts/questions.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { decide, editQuestion, fetchReports, resolveReport } from '../../review/api.js';
import { draftOf, editOf, isDirty, settledByFields, type Draft } from './editor-model.js';
import { categoriesOf, pageChecked, type Category } from './reasons.js';

type T = (key: MessageKey) => string;

/** The learners' open reports on the question; resolving them settles "reported". */
function useOpenReports(id: string) {
  const { state, reload } = useQuery(useCallback(() => fetchReports(id), [id]));
  const open =
    state.status === 'ready' ? state.data.reports.filter((r) => !r.resolved).map((r) => r.id) : [];
  return { open, reload };
}

function savedLine(q: QuestionResponse, t: T) {
  const saved = fill(t('xr.imp.ed.saved'), { v: q.version });
  if (q.status === 'eligible') return `${saved} ${t('xr.imp.ed.ready')}`;
  if (q.status !== 'needs_review') return saved;
  const still = categoriesOf(q.reviewReasons).map((c) => t(`xr.imp.reason.${c}`));
  return `${saved} ${fill(t('xr.imp.ed.still'), { list: still.join(', ') })}`;
}

/** Approval settles what the owner checked by looking (the answer, other notes) once all is. */
async function approveIfAllChecked(q: QuestionResponse, checked: readonly Category[]) {
  const left = categoriesOf(q.reviewReasons);
  if (q.status !== 'needs_review' || left.length === 0) return q;
  if (!left.every((c) => checked.includes(c))) return q;
  return decide(q.id, 'approve').catch(() => q);
}

/**
 * One question in the editor: the draft, what still holds it, and Save, which writes one new
 * version with the checked reasons settled (BE-17, BE-18); nothing is made ready the server
 * would not make ready.
 */
export function useEditor(initial: QuestionResponse) {
  const { t } = useI18n();
  const [q, setQ] = useState(initial);
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial));
  const [resolved, setResolved] = useState<Category[]>([]);
  const [fromAi, setFromAi] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const reports = useOpenReports(q.id);
  const reasons = reports.open.length > 0 ? [...q.reviewReasons, 'reported'] : q.reviewReasons;
  const fields: Partial<Record<Category, boolean>> = settledByFields(draft);
  const open = categoriesOf(reasons).filter((c) => !resolved.includes(c) && !fields[c]);
  const replace = (next: QuestionResponse, line: string | null) => {
    setQ(next);
    setDraft(draftOf(next));
    setResolved([]);
    setFromAi(false);
    setNotice(line);
  };
  const save = useAction(async () => {
    const codes = resolved.flatMap((c) => pageChecked(q.reviewReasons, c));
    const edit = { ...editOf(q, draft, codes), ...(fromAi ? { fromAiSuggestion: true } : {}) };
    const saved = await editQuestion(q.id, edit);
    if (resolved.includes('reported')) for (const id of reports.open) await resolveReport(id);
    reports.reload();
    const next = await approveIfAllChecked(saved, resolved);
    replace(next, savedLine(next, t));
  });
  const onDraft = (patch: Partial<Draft>, ai = false) => {
    setDraft((d) => ({ ...d, ...patch }));
    if (ai) setFromAi(true);
    setNotice(null);
  };
  return {
    q,
    draft,
    open,
    notice,
    save,
    onDraft,
    replace,
    resolve: (c: Category) => setResolved((x) => [...x, c]),
    canSave: (isDirty(q, draft) || resolved.length > 0) && !save.busy,
  };
}

export type Editor = ReturnType<typeof useEditor>;
