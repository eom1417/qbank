import { useCallback, useState } from 'react';
import type { PageReadingResponse } from '../../../../contracts/review.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  InlineStatus,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import { Combine, Scan } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchPageReading, reassembleQuestion } from '../../review/page-reading-api.js';
import { colourOf, GROUP_KEYS, ROLE_GROUPS, roleLabel } from '../../review/unit-roles.js';
import { useRoleChanges } from '../../review/use-role-changes.js';
import { PageCanvas } from './PageCanvas.js';
import type { Editor } from './use-editor.js';

/** What each outline colour means; a dashed outline is a picture. */
function Legend() {
  const { t } = useI18n();
  return (
    <ul className="x-chiplist" aria-label={t('xr.g5.read.legend')}>
      {ROLE_GROUPS.map((group) => (
        <li key={group}>
          <span aria-hidden="true" style={{ color: colourOf(group) }}>
            ■
          </span>{' '}
          {t(GROUP_KEYS[group])}
        </li>
      ))}
      <li>
        <span aria-hidden="true">⬚</span> {t('xr.g5.read.picture')}
      </li>
    </ul>
  );
}

/** The pages with their units outlined by role, the owner's changes, and re-assembly (Q26). */
function Reading({ ed, reading }: { ed: Editor; reading: PageReadingResponse }) {
  const { t } = useI18n();
  const edit = useRoleChanges(reading);
  const { unit } = edit;
  const save = useAction(async () => {
    const body = { expectedVersion: ed.q.version, roles: edit.roles() };
    ed.replace(await reassembleQuestion(ed.q.id, body), t('xr.g5.read.saved'));
  });
  const noImage = reading.pages.some((page) => !page.imageUrl);
  return (
    <div className="x-form">
      <Legend />
      {noImage && <p className="x-hint">{t('xr.g5.read.noImage')}</p>}
      {reading.pages.map((page) => (
        <figure key={page.page} className="x-screen-page">
          <PageCanvas
            page={page}
            roleOf={edit.roleOf}
            selected={edit.selected}
            onSelect={edit.setSelected}
          />
        </figure>
      ))}
      {unit ? (
        <SelectField
          label={fill(t('xr.g5.read.role'), { unit: unit.text ?? t('xr.g5.read.picture') })}
          value={edit.roleOf(unit)}
          options={edit.choices.map((value) => ({ value, label: roleLabel(t, value) }))}
          onChange={edit.setRole}
        />
      ) : (
        <p className="x-hint">{t('xr.g5.read.pick')}</p>
      )}
      <div className="x-actions">
        <Button
          icon={Combine}
          disabled={edit.count === 0 || save.busy}
          onClick={() => void save.run()}
        >
          {fill(t('xr.g5.read.reassemble'), { n: edit.count })}
        </Button>
        {save.error && <InlineStatus tone="danger">{t(save.error)}</InlineStatus>}
      </div>
    </div>
  );
}

function Loaded({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const id = ed.q.id;
  const { state } = useQuery(useCallback(() => fetchPageReading(id), [id]));
  if (state.status === 'loading') return <ProgressUnknown label={t('xr.imp.loading')} />;
  if (state.status === 'error') return <InlineStatus tone="danger">{t(state.error)}</InlineStatus>;
  if (!state.data.available) return <p className="x-hint">{t('xr.g5.read.unavailable')}</p>;
  return <Reading ed={ed} reading={state.data} />;
}

/**
 * "The page as read" (M34 P6, Q26): the original page with each unit outlined by its role; the
 * owner changes roles and re-assembles the question from its units, saved as a new version.
 */
export function EditorPageReading({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <PageSection title={t('xr.g5.read.title')}>
      {open ? (
        // A new version reads the page again, its roles as saved.
        <Loaded key={ed.q.version} ed={ed} />
      ) : (
        <>
          <p className="x-hint">{t('xr.g5.read.what')}</p>
          <div className="x-actions">
            <Button icon={Scan} onClick={() => setOpen(true)}>
              {t('xr.g5.read.open')}
            </Button>
          </div>
        </>
      )}
    </PageSection>
  );
}
