import { Button } from '../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../design-system/components/xr/core/Data.js';
import { FileUp, Library, Plus } from '../../design-system/components/xr/core/icons.js';
import { PageHeader } from '../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../l10n.js';
import { go } from '../router.js';
import { useDb, type Db } from '../sim/db.js';
import { studyBanks } from '../sim/pool.js';
import {
  AttentionSection,
  ContinueSection,
  GoalSection,
  RecentSection,
} from './home/HomeSections.js';

function FirstUse({ d }: { d: Db }) {
  const l = useL();
  if (d.role === 'owner')
    return (
      <EmptyState
        icon={FileUp}
        title={l('Import your first book', 'استورد كتابك الأول')}
        body={l(
          'Upload a PDF of a question bank. Questions become available as each page is read.',
          'ارفع ملف PDF لبنك أسئلة. تصبح الأسئلة متاحة كلما قُرئت صفحة.',
        )}
        action={
          <Button variant="primary" icon={FileUp} onClick={() => go('#/imports')}>
            {l('Import a book', 'استورد كتابًا')}
          </Button>
        }
      />
    );
  return (
    <EmptyState
      icon={Library}
      title={l('Nothing is shared with you yet', 'لم يُشارك معك شيء بعد')}
      body={l(
        'When someone invites you to a bank, it appears here and in your library.',
        'عندما يدعوك أحد إلى بنك يظهر هنا وفي مكتبتك.',
      )}
    />
  );
}

/** Home (S-03): what to continue, this week, what needs you, recent results. Live data only. */
export function HomeScreen() {
  const l = useL();
  const d = useDb();
  const start = (
    <Button variant="primary" icon={Plus} onClick={() => go('#/study/new')}>
      {l('New session', 'جلسة جديدة')}
    </Button>
  );
  if (studyBanks(d).length === 0)
    return (
      <>
        <PageHeader title={l('Welcome', 'مرحبًا')} />
        <FirstUse d={d} />
      </>
    );
  return (
    <>
      <PageHeader title={l('Home', 'الرئيسية')} actions={start} />
      <ContinueSection d={d} />
      <GoalSection d={d} />
      <AttentionSection d={d} />
      <RecentSection d={d} />
    </>
  );
}
