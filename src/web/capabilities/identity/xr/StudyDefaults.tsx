import { useRef, useState } from 'react';
import type { AccountPreferences } from '../../../../contracts/identity.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { RotateCcw } from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { errorMessageKey } from '../../../platform/api/messages.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { useSession } from '../session.js';
import { explanationOptions, STUDY_DEFAULTS } from '../study-defaults.js';

type Explanation = AccountPreferences['explanationMode'];
const MOST = 200;

/** A whole number of questions the server accepts (1–200); empty while the learner types. */
const validSize = (text: string) => {
  const n = Number(text);
  return text !== '' && Number.isInteger(n) && n >= 1 && n <= MOST;
};

/** Saves each change in order, so the account ends with the last one even while typing. */
function useInOrder() {
  const { updateAccount } = useSession();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [error, setError] = useState<MessageKey | null>(null);
  const save = (changes: Partial<AccountPreferences>) => {
    queue.current = queue.current
      .then(() => updateAccount(changes))
      .then(
        () => setError(null),
        (failure: unknown) => setError(errorMessageKey(failure)),
      );
  };
  return { save, error };
}

function Fields({ preferences }: { preferences: AccountPreferences }) {
  const { t } = useI18n();
  const [size, setSize] = useState(String(preferences.defaultSessionSize));
  const { save, error } = useInOrder();
  const onSize = (text: string) => {
    setSize(text);
    if (validSize(text)) save({ defaultSessionSize: Number(text) });
  };
  const reset = () => {
    setSize(String(STUDY_DEFAULTS.defaultSessionSize));
    save(STUDY_DEFAULTS);
  };
  const modes = explanationOptions(t);
  return (
    <div className="x-form">
      <TextField
        type="number"
        label={t('settings.study.sessionSize')}
        value={size}
        error={validSize(size) ? undefined : t('field.outOfRange')}
        onChange={onSize}
      />
      <SelectField<Explanation>
        label={t('settings.study.explanation')}
        value={preferences.explanationMode}
        options={modes}
        onChange={(explanationMode) => save({ explanationMode })}
      />
      <div className="x-actions">
        <Button variant="quiet" icon={RotateCcw} onClick={reset}>
          {t('settings.study.reset')}
        </Button>
        {error && <InlineStatus tone="danger">{t(error)}</InlineStatus>}
      </div>
    </div>
  );
}

/**
 * Study defaults (UI-25): how many questions a new session starts with and when the source
 * explanation shows. Each change is saved to the account at once, so it follows every device.
 */
export function StudyDefaults() {
  const { t } = useI18n();
  const { state } = useSession();
  if (state.status !== 'signed-in') return null;
  const { preferences } = state.account;
  return (
    <PageSection title={t('settings.study.title')}>
      <Fields preferences={preferences} />
    </PageSection>
  );
}
