import { useState } from 'react';
import type { ItemResponse } from '../../../contracts/study.js';
import { Alert, Button, Row, SelectField } from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { reportQuestion, setMark } from './api.js';

const REPORTS = ['ambiguous', 'image_missing', 'wrong_key', 'other'] as const;

type ReportKind = (typeof REPORTS)[number];

/** Choosing what is wrong and sending it to review; nothing changes on its own. */
function ReportForm({
  sessionId,
  position,
  onSent,
}: {
  sessionId: string;
  position: number;
  onSent(): void;
}) {
  const { t } = useI18n();
  const [kind, setKind] = useState<ReportKind>('ambiguous');
  const report = useAction(async () => {
    await reportQuestion(sessionId, position, kind);
    onSent();
  });
  return (
    <Row>
      <SelectField
        label={t('study.report.kind')}
        value={kind}
        options={REPORTS.map((k) => ({ value: k, label: t(`editor.report.${k}`) }))}
        onChange={(e) => setKind(e.target.value as ReportKind)}
      />
      <Button variant="secondary" busy={report.busy} onClick={() => void report.run()}>
        {t('study.report.send')}
      </Button>
    </Row>
  );
}

/** A one-tap mark: pressed while it is on. */
function Toggle(props: { on: boolean; busy: boolean; label: string; onClick(): void }) {
  return (
    <Button variant="ghost" busy={props.busy} aria-pressed={props.on} onClick={props.onClick}>
      {props.label}
    </Button>
  );
}

/** Flag, favourite and report (FR-12-007, FR-09-010): none of them is an answer. */
export function MarksBar({
  sessionId,
  item,
  onChange,
}: {
  sessionId: string;
  item: ItemResponse;
  onChange(item: ItemResponse): void;
}) {
  const { t } = useI18n();
  const [reporting, setReporting] = useState(false);
  const [sent, setSent] = useState(false);
  const mark = useAction(async (change: { flagged?: boolean; favorite?: boolean }) => {
    onChange({ ...item, ...(await setMark(sessionId, item.position, change)) });
  });
  if (!item.questionId) return null;
  return (
    <>
      <Row>
        <Toggle
          on={item.flagged}
          busy={mark.busy}
          label={t(item.flagged ? 'study.unflag' : 'study.flag')}
          onClick={() => void mark.run({ flagged: !item.flagged })}
        />
        <Toggle
          on={item.favorite}
          busy={mark.busy}
          label={t(item.favorite ? 'study.unfavorite' : 'study.favorite')}
          onClick={() => void mark.run({ favorite: !item.favorite })}
        />
        <Button variant="ghost" onClick={() => setReporting(!reporting)}>
          {t('study.report')}
        </Button>
      </Row>
      {reporting && (
        <ReportForm
          sessionId={sessionId}
          position={item.position}
          onSent={() => {
            setSent(true);
            setReporting(false);
          }}
        />
      )}
      {sent && <Alert tone="success">{t('study.report.sent')}</Alert>}
      {mark.error && <Alert tone="error">{t(mark.error)}</Alert>}
    </>
  );
}
