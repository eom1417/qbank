import { useState } from 'react';
import { Alert, Button, MutedText, Row, SelectField } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { assignTag, fetchTags } from './taxonomy-api.js';

// M51: one classification put on (or taken off) many chosen questions at once, by hand. The
// server keeps only the owner's own questions; the count says how many changed.

export function BulkTagBar({ questionIds }: { questionIds: readonly string[] }) {
  const { t } = useI18n();
  const { state } = useQuery(fetchTags);
  const [tagId, setTagId] = useState('');
  const [changed, setChanged] = useState<number | null>(null);
  const action = useAction(async (change: 'add' | 'remove') => {
    const reply = await assignTag(tagId, { [change]: [...questionIds] });
    setChanged(change === 'add' ? reply.added : reply.removed);
  });
  if (state.status !== 'ready' || state.data.tags.length === 0) return null;
  const ready = tagId !== '' && questionIds.length > 0;
  return (
    <Row>
      <SelectField
        label={t('classes.bulk.choose')}
        value={tagId}
        onChange={(event) => setTagId(event.target.value)}
        options={[
          { value: '', label: t('classes.mergeNone') },
          ...state.data.tags.map((tag) => ({ value: tag.id, label: tag.name })),
        ]}
      />
      <Button
        variant="secondary"
        disabled={!ready}
        busy={action.busy}
        onClick={() => void action.run('add')}
      >
        {t('classes.bulk.add')}
      </Button>
      <Button
        variant="ghost"
        disabled={!ready}
        busy={action.busy}
        onClick={() => void action.run('remove')}
      >
        {t('classes.bulk.remove')}
      </Button>
      {changed !== null && (
        <MutedText>
          {t('classes.bulk.done')} {changed}
        </MutedText>
      )}
      {action.error && <Alert tone="error">{t(action.error)}</Alert>}
    </Row>
  );
}
