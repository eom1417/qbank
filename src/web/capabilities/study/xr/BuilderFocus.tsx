import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { Choices } from './builder-model.js';

type Tag = Choices['tags']['systems'][number];

const chipsOf = (tags: readonly Tag[]) =>
  tags.map((tag) => ({ value: tag.id, label: tag.name, count: tag.questions }));

/** One tag group as chips with their question counts; nothing when the scope holds none. */
function TagChips(props: {
  label: string;
  tags: readonly Tag[];
  selected: readonly string[];
  onChange(next: string[]): void;
}) {
  if (props.tags.length === 0) return null;
  return (
    <>
      <span className="x-field-label">{props.label}</span>
      <Chips
        label={props.label}
        options={chipsOf(props.tags)}
        selected={props.selected}
        onChange={props.onChange}
      />
    </>
  );
}

/** A chosen main category's own subtopics; they narrow only that branch (M50). */
function Subtopics({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  const { tags, subtopicIds, setSubtopicIds } = choices;
  return choices.categoryIds.map((categoryId) => {
    const category = tags.categories.find((c) => c.id === categoryId);
    const subs = tags.subtopics.filter((s) => s.parentIds.includes(categoryId));
    if (!category || subs.length === 0) return null;
    return (
      <TagChips
        key={categoryId}
        label={fill(t('xr.build.subtopics'), { name: category.name })}
        tags={subs}
        selected={subtopicIds[categoryId] ?? []}
        onChange={(next) => setSubtopicIds({ ...subtopicIds, [categoryId]: next })}
      />
    );
  });
}

/** Systems, main categories and their subtopics, topics, with server counts (M50). */
export function FocusFields({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  const { tags } = choices;
  return (
    <>
      <TagChips
        label={t('xr.build.systems')}
        tags={tags.systems}
        selected={choices.systemTagIds}
        onChange={choices.setSystemTagIds}
      />
      <TagChips
        label={t('xr.build.categories')}
        tags={tags.categories}
        selected={choices.categoryIds}
        onChange={choices.setCategoryIds}
      />
      <Subtopics choices={choices} />
      <TagChips
        label={t('xr.build.topics')}
        tags={tags.topics}
        selected={choices.tagIds}
        onChange={choices.setTagIds}
      />
      {(tags.untagged > 0 || choices.untaggedOnly) && (
        <Checkbox
          label={fill(t('xr.build.untagged'), { n: tags.untagged })}
          checked={choices.untaggedOnly}
          onChange={choices.setUntaggedOnly}
        />
      )}
    </>
  );
}

/** 3 · Focus: the tag filters, and that none picked means all of them. */
export function FocusSection({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  return (
    <PageSection title={t('xr.build.focus')}>
      <div className="x-form">
        <FocusFields choices={choices} />
        <p className="x-hint">{t('xr.build.allOf')}</p>
      </div>
    </PageSection>
  );
}
