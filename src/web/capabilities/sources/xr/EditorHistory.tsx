import { useDates } from '../../../platform/i18n/dates.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useCallback } from 'react';
import type { QuestionVersion } from '../../../../contracts/review.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { History } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { fetchHistory, restoreVersion } from '../../review/api.js';
import { originLabel } from '../../review/labels.js';
import type { Editor } from './use-editor.js';
import { WordDiff } from './WordDiff.js';

/** A version's words as one text: the stem, then each option, then the key. */
const versionText = (v: QuestionVersion) =>
  [v.stem, ...v.options.map((o) => `${o.letter}. ${o.text}`), `→ ${v.answers.join(', ')}`].join(
    '\n',
  );

interface VersionProps {
  version: QuestionVersion;
  previous: QuestionVersion | undefined;
  current: boolean;
  busy: boolean;
  onRestore(): void;
}

function Version({ version, previous, current, busy, onRestore }: VersionProps) {
  const { t } = useI18n();
  const { moment } = useDates();
  const title = fill(t('xr.g5.hist.version'), { v: version.version });
  return (
    <li className="x-issue">
      <p>
        <strong>{title}</strong>
        {` · ${originLabel(t, version.origin)} · ${moment(version.createdAt)}`}
      </p>
      <WordDiff
        before={previous ? versionText(previous) : ''}
        after={versionText(version)}
        label={fill(t('xr.g5.hist.changes'), { v: version.version })}
      />
      {!current && (
        <div className="x-actions">
          <Button size="compact" icon={History} disabled={busy} onClick={onRestore}>
            {t('xr.g5.hist.restore')}
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * Every saved version, newest first, each with what made it and what it changed from the one
 * before (FR-09-008, UAT-033); an earlier one is brought back as a new version. The caller
 * mounts it again for each saved version, so the list is always the server's latest.
 */
export function EditorHistory({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const { id } = ed.q;
  const { state } = useQuery(useCallback(() => fetchHistory(id), [id]));
  const restore = useAction(async (v: number) =>
    ed.replace(await restoreVersion(id, v), fill(t('xr.g5.hist.restored'), { v })),
  );
  if (state.status !== 'ready') return null;
  const { versions } = state.data;
  if (versions.length === 0) return null;
  return (
    <PageSection title={t('xr.g5.hist.title')}>
      <ul className="x-issues">
        {versions.map((v, i) => (
          <Version
            key={v.version}
            version={v}
            previous={versions[i + 1]}
            current={i === 0}
            busy={restore.busy}
            onRestore={() => void restore.run(v.version)}
          />
        ))}
      </ul>
      {restore.error && <InlineStatus tone="danger">{t(restore.error)}</InlineStatus>}
    </PageSection>
  );
}
