import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  buttonClass,
  Card,
  MutedText,
  Row,
  Stack,
  Subtitle,
} from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';
import { useSession } from '../identity/session.js';
import { fetchDue } from '../study/api.js';
import { fetchBanks } from '../library/api.js';
import { fetchRecentImports } from '../sources/api.js';
import { importOutcome, type ImportOutcome } from './import-outcome.js';

const SEEN_KEY = 'qbank.notices.seen';
const PERIOD_MS = { daily: 24 * 3600 * 1000, weekly: 7 * 24 * 3600 * 1000 } as const;

/** How an ended import is announced: never success when it was partial (FR-22-003). */
const IMPORT_TEXT: Record<ImportOutcome, MessageKey> = {
  review: 'notice.import.review',
  partial: 'notice.import.partial',
  failed: 'notice.import.failed',
  done: 'notice.import.done',
};
const importText = (stage: string) => IMPORT_TEXT[importOutcome(stage)];

/** Due reviews, only when the owner turned reminders on, at most once per period (FR-22-004). */
function useDueReminder() {
  const { state } = useSession();
  const reminders =
    state.status === 'signed-in' ? state.account.preferences.reviewReminders : 'off';
  const load = useCallback(async () => {
    if (reminders === 'off') return 0;
    const seen = Number(localStorage.getItem(SEEN_KEY) ?? 0);
    if (Date.now() - seen < PERIOD_MS[reminders]) return 0;
    const banks = (await fetchBanks()).banks.map((b) => b.id);
    return banks.length === 0 ? 0 : (await fetchDue(banks)).count;
  }, [reminders]);
  return useQuery(load).state;
}

/** Imports that ended lately and, if wanted, today's due reviews (M14.4); quiet otherwise. */
export function NoticesCard() {
  const { t } = useI18n();
  const imports = useQuery(fetchRecentImports).state;
  const due = useDueReminder();
  const [hidden, setHidden] = useState(false);
  const recent = imports.status === 'ready' ? imports.data.imports.slice(0, 3) : [];
  const dueCount = due.status === 'ready' ? due.data : 0;
  if (hidden || (recent.length === 0 && dueCount === 0)) return null;
  const hide = () => {
    localStorage.setItem(SEEN_KEY, String(Date.now()));
    setHidden(true);
  };
  return (
    <Card>
      <Stack>
        <Subtitle>{t('notice.title')}</Subtitle>
        {recent.map((i) => (
          <Row key={i.id}>
            <MutedText>
              {t(importText(i.stage))} <bdi>{i.fileName}</bdi> ({i.questionsFound} · {i.needsReview}
              )
            </MutedText>
            <Link to={`/imports/${i.id}`}>{t('notice.import.open')}</Link>
          </Row>
        ))}
        {dueCount > 0 && (
          <Row>
            <MutedText>
              {t('notice.due')} {dueCount}
            </MutedText>
            <Link className={buttonClass('secondary')} to="/study/plan">
              {t('notice.due.go')}
            </Link>
          </Row>
        )}
        <Button variant="ghost" onClick={hide}>
          {t('notice.dismiss')}
        </Button>
      </Stack>
    </Card>
  );
}
