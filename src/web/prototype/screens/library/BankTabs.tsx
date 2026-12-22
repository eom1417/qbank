import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  FileUp,
  FolderTree,
  Link2,
  Mail,
  Pencil,
  Share2,
} from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';
import { bankQuestions, questionsWithTag } from '../../sim/library-actions.js';

/** Classifications used by this bank's questions, with counts; editing is in the manager. */
export function BankClassification({ bankId }: { bankId: string }) {
  const l = useL();
  const d = useDb();
  const ids = new Set(bankQuestions(d, bankId).map((c) => c.id));
  const used = d.tags
    .map((t) => ({ t, n: questionsWithTag(d, t.id).filter((id) => ids.has(id)).length }))
    .filter((x) => x.n > 0);
  return (
    <>
      <Rows label={l('Classifications in this bank', 'التصنيفات في هذا البنك')}>
        {used.map(({ t, n }) => (
          <Row
            key={t.id}
            icon={FolderTree}
            title={<bdi>{t.name}</bdi>}
            aside={n}
            href={`#/library/questions?tag=${t.id}`}
          />
        ))}
      </Rows>
      <div className="proto-actions">
        <Button onClick={() => go('#/library/classification')}>
          {l('Manage classification', 'أدر التصنيف')}
        </Button>
      </div>
    </>
  );
}

/** Who can study this bank and which links use it. */
export function BankSharing({ bankId }: { bankId: string }) {
  const l = useL();
  const d = useDb();
  const invites = d.invites.filter((i) => i.bankIds.includes(bankId));
  const links = d.links.filter((x) => x.bankId === bankId);
  return (
    <>
      <PageSection title={l('Invited learners', 'المتعلمون المدعوون')}>
        <Rows label={l('Invited learners', 'المتعلمون المدعوون')}>
          {invites.map((i) => (
            <Row key={i.id} icon={Mail} title={i.email} aside={<Badge>{i.status}</Badge>} />
          ))}
        </Rows>
      </PageSection>
      <PageSection title={l('Links', 'الروابط')}>
        <Rows label={l('Links', 'الروابط')}>
          {links.map((x) => (
            <Row key={x.id} icon={Link2} title={x.title} aside={<Badge>{x.status}</Badge>} />
          ))}
        </Rows>
      </PageSection>
      <Button icon={Share2} onClick={() => go('#/library/sharing')}>
        {l('Manage sharing', 'أدر المشاركة')}
      </Button>
    </>
  );
}

/** Imports into this bank and question edits. */
export function BankActivity({ bankId }: { bankId: string }) {
  const l = useL();
  const d = useDb();
  const jobs = d.jobs.filter((j) => j.bankId === bankId);
  const edits = d.held.filter((h) => h.bankId === bankId && h.version > 1);
  if (jobs.length + edits.length === 0)
    return <EmptyState icon={FileUp} title={l('No activity yet', 'لا نشاط بعد')} />;
  return (
    <Rows label={l('Activity', 'النشاط')}>
      {jobs.map((j) => (
        <Row
          key={j.id}
          icon={FileUp}
          title={<bdi>{j.file}</bdi>}
          meta={l('Import', 'استيراد')}
          href={`#/imports/job?id=${j.id}`}
        />
      ))}
      {edits.map((h) => (
        <Row
          key={h.id}
          icon={Pencil}
          title={<bdi>{h.printed}</bdi>}
          meta={l(`Edited · version ${h.version}`, `حُرّر · الإصدار ${h.version}`)}
          href={`#/imports/edit?id=${h.id}`}
        />
      ))}
    </Rows>
  );
}
