import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import type { SourceListResponse } from '../../../../contracts/sources.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  FileUp,
  FolderTree,
  KeyRound,
  Link2,
  Mail,
  Pencil,
  Share2,
} from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchShares } from '../../channels/api.js';
import { fetchQueue } from '../../review/api.js';
import { fetchFacets, fetchInvites } from '../../study/api.js';
import { BankChapters } from './BankChapters.js';

const readyData = <T,>(state: { status: string; data?: T }) =>
  state.status === 'ready' ? (state as { data: T }).data : null;

/**
 * Classifications used by this bank's ready questions, with counts (editing is in the manager),
 * then the bank's own chapters and topics.
 */
export function BankClassification({ bankId }: { bankId: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const load = useCallback(() => fetchFacets({ bankIds: [bankId] }), [bankId]);
  const used = (readyData(useQuery(load).state)?.tags ?? []).filter((tag) => tag.name !== '');
  return (
    <>
      <Rows label={t('xr.bank.classesIn')}>
        {used.map((tag) => (
          <Row
            key={tag.id}
            icon={FolderTree}
            title={<bdi>{tag.name}</bdi>}
            aside={tag.questions}
            href={`/library/questions?bank=${bankId}&tag=${tag.id}`}
          />
        ))}
      </Rows>
      <div className="x-actions">
        <Button onClick={() => void navigate('/library/classification')}>
          {t('xr.bank.manageClasses')}
        </Button>
      </div>
      <BankChapters bankId={bankId} />
    </>
  );
}

/** Who was invited to study this bank and which links draw from it. */
export function BankSharing({ bankId }: { bankId: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const invites = readyData(useQuery(fetchInvites).state)?.sent ?? [];
  const loadShares = useCallback(() => fetchShares(bankId), [bankId]);
  const links = readyData(useQuery(loadShares).state)?.shares ?? [];
  const mine = invites.filter((i) => i.banks.some((b) => b.id === bankId));
  return (
    <>
      <PageSection title={t('xr.bank.invited')}>
        <Rows label={t('xr.bank.invited')}>
          {mine.map((i) => (
            <Row
              key={i.id}
              icon={Mail}
              title={i.email}
              aside={<Badge>{t(`invites.status.${i.status}`)}</Badge>}
            />
          ))}
        </Rows>
      </PageSection>
      <PageSection title={t('xr.bank.links')}>
        <Rows label={t('xr.bank.links')}>
          {links.map((x) => (
            <Row
              key={x.id}
              icon={Link2}
              title={<bdi>{x.name}</bdi>}
              aside={<Badge>{t(`xr.share.${x.status}`)}</Badge>}
              href={`/banks/${bankId}/channels?share=${x.id}`}
            />
          ))}
        </Rows>
      </PageSection>
      <div className="x-actions">
        <Button icon={Share2} onClick={() => void navigate('/sharing')}>
          {t('xr.bank.manageSharing')}
        </Button>
        <Button icon={KeyRound} onClick={() => void navigate(`/banks/${bankId}/channels`)}>
          {t('xr.bank.shares')}
        </Button>
      </div>
    </>
  );
}

type Source = SourceListResponse['sources'][number];

/** Imports into this bank, newest first, then the waiting questions already edited. */
export function BankActivity(props: { bankId: string; sources: readonly Source[] }) {
  const { t } = useI18n();
  const { bankId, sources } = props;
  const { state } = useQuery(useCallback(() => fetchQueue(bankId), [bankId]));
  const edited = (readyData(state)?.items ?? []).filter((q) => q.version > 1);
  if (sources.length + edited.length === 0)
    return <EmptyState icon={FileUp} title={t('xr.bank.noActivity')} />;
  const newest = [...sources].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <Rows label={t('xr.bank.tab.activity')}>
      {newest.map((s) => (
        <Row
          key={s.id}
          icon={FileUp}
          title={<bdi>{s.fileName}</bdi>}
          meta={t('xr.bank.importEvent')}
          href={`/imports/${s.latestImport.id}`}
        />
      ))}
      {edited.map((q) => (
        <Row
          key={q.id}
          icon={Pencil}
          title={<bdi>{q.excerpt}</bdi>}
          meta={fill(t('xr.bank.edited'), { n: q.version })}
          href={`/questions/${q.id}/edit`}
        />
      ))}
    </Rows>
  );
}
