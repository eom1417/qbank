import { useState } from 'react';
import { useNavigate } from 'react-router';
import { BROWSE_PAGE_MAX, type BrowseRow } from '../../../../contracts/browse.js';
import { markQuestions } from '../../../capabilities/library/browse-api.js';
import { assignTag, fetchTags } from '../../../capabilities/library/taxonomy-api.js';
import { SelectionBar } from '../../../capabilities/library/xr/SelectionBar.js';
import { startStudy } from '../../../capabilities/study/api.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Check, Flag, Play } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Problem } from '../../../capabilities/library/xr/Problem.js';

/** One classification put on every chosen question (M51); the server says how many changed. */
function Classify({ ids, onAdded }: { ids: readonly string[]; onAdded(n: number): void }) {
  const { t } = useI18n();
  const { state } = useQuery(fetchTags);
  const [tag, setTag] = useState('');
  const add = useAction(async () => onAdded((await assignTag(tag, { add: [...ids] })).added));
  const tags = [
    { value: '', label: t('xr.qb.chooseClass') },
    ...(state.status === 'ready' ? state.data.tags : []).map((x) => ({
      value: x.id,
      label: x.name,
    })),
  ];
  return (
    <>
      <SelectField label={t('xr.qb.addToClass')} value={tag} options={tags} onChange={setTag} />
      <Button size="compact" disabled={!tag || add.busy} onClick={() => void add.run()}>
        {t('xr.qb.add')}
      </Button>
    </>
  );
}

/** A Tutor session of exactly the chosen ready questions (BE-14). */
function useStudySelected(ready: readonly BrowseRow[]) {
  const navigate = useNavigate();
  return useAction(async () => {
    const bankIds = [...new Set(ready.map((r) => r.bankId))];
    const questionIds = ready.map((r) => r.id);
    const session = await startStudy({ bankIds, questionIds }, 'random', questionIds.length);
    void navigate(`/study/sessions/${session.id}`);
  });
}

/** What can be done with the chosen questions: classify, flag, or study the ready ones. */
export function BulkBar({ rows, onDone }: { rows: readonly BrowseRow[]; onDone(): void }) {
  const { t } = useI18n();
  const ids = rows.map((r) => r.id);
  const ready = rows.filter((r) => r.status === 'eligible');
  const [added, setAdded] = useState<number | null>(null);
  const flag = useAction(async () => {
    await markQuestions(ids, { flagged: true });
    onDone();
  });
  const study = useStudySelected(ready);
  const error = flag.error ?? study.error;
  const tooMany = ready.length === 0 || ready.length > 200;
  return (
    <>
      <SelectionBar count={rows.length}>
        <Classify ids={ids} onAdded={setAdded} />
        <Button
          size="compact"
          icon={Flag}
          disabled={flag.busy || ids.length > BROWSE_PAGE_MAX}
          onClick={() => void flag.run()}
        >
          {t('xr.qb.flagAction')}
        </Button>
        <Button
          size="compact"
          variant="primary"
          icon={Play}
          disabled={tooMany || study.busy}
          onClick={() => void study.run()}
        >
          {t('xr.qb.studySelected')}
        </Button>
        {added !== null && (
          <InlineStatus tone="quiet" icon={Check}>
            {fill(t('xr.qb.added'), { n: added })}
          </InlineStatus>
        )}
      </SelectionBar>
      <Problem error={error} />
    </>
  );
}
