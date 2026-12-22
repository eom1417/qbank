import { useId } from 'react';
import { Alert, Button, Checkbox, Stack } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fill } from '../../platform/i18n/fill.js';
import type { RuleProps } from './RuleGroup.js';
import { RulesReveal, RulesRecords } from './RulesAfter.js';
import { RulesWhat, RulesWho } from './RulesWhatWho.js';
import { RulesWhen } from './RulesWhen.js';
import type { ShareDraft } from './use-share-draft.js';
import { chapterChoices, useExposure, type Chapter } from './use-share-scope.js';

/** Which chapters are shared; none chosen means the whole bank. */
export function ChapterChoice({ draft, chapters }: { draft: ShareDraft; chapters: Chapter[] }) {
  const { t } = useI18n();
  if (chapters.length === 0) return null;
  return (
    <fieldset className="qb-stack">
      <legend className="qb-field__label">{t('sharing.form.chapters')}</legend>
      {chapterChoices(draft, chapters).map((chapter) => (
        <Checkbox
          key={chapter.id}
          label={<bdi>{chapter.name}</bdi>}
          checked={chapter.checked}
          onChange={chapter.toggle}
        />
      ))}
    </fieldset>
  );
}

/** Before publishing: how much of this choice already went out, or is held by an exam. */
export function ExposureNotice({ bankId, draft }: { bankId: string; draft: ShareDraft }) {
  const { t } = useI18n();
  const exposure = useExposure(bankId, draft.policy.content);
  if (!exposure) return null;
  const { inScope, exposed, reserved } = exposure;
  const showReserved = draft.kind === 'agent' && reserved > 0;
  return (
    <Alert tone="info">
      <Stack>
        <span>{fill(t('sharing.exposure.inScope'), { n: inScope })}</span>
        {exposed > 0 && <strong>{fill(t('sharing.exposure.exposed'), { n: exposed })}</strong>}
        {showReserved && <span>{fill(t('sharing.exposure.reserved'), { n: reserved })}</span>}
      </Stack>
    </Alert>
  );
}

/** Everything beyond the name, chapters and size, grouped by the six questions, folded away. */
export function AdvancedRules(props: RuleProps & { open: boolean; onToggle(): void }) {
  const { t } = useI18n();
  const regionId = useId();
  return (
    <Stack>
      <Button
        variant="ghost"
        aria-expanded={props.open}
        aria-controls={regionId}
        onClick={props.onToggle}
      >
        {t(props.open ? 'sharing.form.advanced.hide' : 'sharing.form.advanced.show')}
      </Button>
      <div id={regionId} hidden={!props.open}>
        <Stack>
          <RulesWhat {...props} />
          <RulesWho {...props} />
          <RulesWhen {...props} />
          <RulesReveal {...props} />
          <RulesRecords {...props} />
        </Stack>
      </div>
    </Stack>
  );
}
