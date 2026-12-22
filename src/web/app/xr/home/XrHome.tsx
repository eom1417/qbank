import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { FileUp, Plus } from '../../../design-system/components/xr/core/icons.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { DueSection } from './HomeDue.js';
import { AttentionSection, RecentSection } from './HomeNeeds.js';
import { ContinueSection, GoalSection } from './HomeProgress.js';
import { useHomeData } from './home-data.js';

/** Home (S-03): what to continue, what is due today, this week, what needs the learner, results. */
export function XrHome() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const data = useHomeData();
  const noBanks = data.banks !== null && data.banks.banks.length === 0;
  const noShared = (data.invites?.received ?? []).every((i) => i.status !== 'active');
  if (noBanks && noShared)
    return (
      <>
        <PageHeader title={t('xr.home.welcome')} />
        <EmptyState
          icon={FileUp}
          title={t('xr.home.first')}
          body={t('xr.home.first.about')}
          action={
            <Button variant="primary" icon={FileUp} onClick={() => void navigate('/library')}>
              {t('xr.home.first.go')}
            </Button>
          }
        />
      </>
    );
  const start = (
    <Button variant="primary" icon={Plus} onClick={() => void navigate('/study')}>
      {t('xr.home.new')}
    </Button>
  );
  return (
    <>
      <PageHeader title={t('xr.home.title')} actions={start} />
      <ContinueSection active={data.active} />
      <DueSection banks={data.banks} />
      <GoalSection goal={data.goal} />
      <AttentionSection data={data} />
      <RecentSection history={data.history} />
    </>
  );
}
