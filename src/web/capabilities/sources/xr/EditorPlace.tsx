import { useCallback } from 'react';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Info } from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchTags, fetchTaxonomy } from '../../library/taxonomy-api.js';
import { withChapter, withTag } from '../../review/classification-state.js';
import { useAnswerImpact } from '../../review/use-answer-impact.js';
import type { Editor } from './use-editor.js';

const LEVELS = ['1', '2', '3', '4', '5'] as const;

/** Before a changed key is saved: the past answers it touches; they keep their grade. */
export function AnswerImpactNote({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const answers = ed.draft.answer ? [ed.draft.answer] : [];
  const changed = answers.join() !== ed.q.answers.join();
  const impact = useAnswerImpact(ed.q.id, answers, changed);
  if (!impact) return null;
  return <Callout icon={Info}>{fill(t('xr.g5.impact'), { ...impact })}</Callout>;
}

/** How hard: the owner's level, or what results say, always saying which (FR-11-005). */
function Difficulty({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const { kind, value } = ed.q.difficulty;
  const levels = [
    { value: '', label: t('xr.g5.diff.none') },
    ...LEVELS.map((level) => ({ value: level, label: t(`xr.g5.diff.${level}`) })),
  ];
  const inferred =
    kind === 'inferred' && value !== null
      ? fill(t('xr.g5.diff.inferred'), { level: t(`xr.g5.diff.${value}` as 'xr.g5.diff.1') })
      : undefined;
  return (
    <SelectField
      label={t('xr.g5.diff')}
      hint={inferred}
      value={ed.place.difficulty}
      options={levels}
      onChange={(difficulty) => ed.onPlace({ ...ed.place, difficulty })}
    />
  );
}

/** Chapter, topic and classifications of the question, from the bank's and account's names. */
export function EditorPlace({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const bankId = ed.q.bankId;
  const taxonomy = useQuery(useCallback(() => fetchTaxonomy(bankId), [bankId])).state;
  const tags = useQuery(fetchTags).state;
  const { place, onPlace } = ed;
  const chapters = taxonomy.status === 'ready' ? taxonomy.data.chapters : [];
  const topics = chapters.find((c) => c.id === place.chapterId)?.topics ?? [];
  const tagList = tags.status === 'ready' ? tags.data.tags : [];
  const none = { value: '', label: t('xr.g5.place.none') };
  return (
    <PageSection title={t('xr.g5.place.title')}>
      <div className="x-form">
        <SelectField
          label={t('xr.g5.place.chapter')}
          value={place.chapterId}
          options={[none, ...chapters.map((c) => ({ value: c.id, label: c.name }))]}
          onChange={(id) => onPlace(withChapter(place, id))}
        />
        <SelectField
          label={t('xr.g5.place.topic')}
          value={place.topicId}
          disabled={topics.length === 0}
          options={[none, ...topics.map((x) => ({ value: x.id, label: x.name }))]}
          onChange={(topicId) => onPlace({ ...place, topicId })}
        />
        {tagList.length > 0 && (
          <fieldset className="x-form">
            <legend className="x-field-label">{t('xr.g5.place.tags')}</legend>
            {tagList.map((tag) => (
              <Checkbox
                key={tag.id}
                label={tag.name}
                checked={place.tagIds.includes(tag.id)}
                onChange={() => onPlace(withTag(place, tag.id))}
              />
            ))}
          </fieldset>
        )}
        <Difficulty ed={ed} />
        <TextField
          label={t('xr.g3.examYear')}
          value={place.examYear}
          onChange={(examYear) => onPlace({ ...place, examYear })}
        />
      </div>
    </PageSection>
  );
}
