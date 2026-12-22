import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Stat, Stats } from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CircleX,
  ClipboardCheck,
  Play,
  RotateCcw,
  X,
} from '../../../design-system/components/xr/core/icons.js';
import { Steps } from '../../../design-system/components/xr/core/Steps.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';
import type { HeldReason, ImportJob } from '../../sim/data-imports.js';
import {
  cancelJob,
  heldOf,
  isActive,
  jobView,
  retryJob,
  type JobView,
} from '../../sim/import-actions.js';
import { useJobClock } from '../../sim/use-jobs.js';
import { StateScreen } from '../StateScreen.js';
import { capabilityText } from './capabilities.js';
import { jobSteps } from './job-steps.js';
import { reasonName } from './reasons.js';
import { progressOf, statusBadge } from './ImportQueue.js';

function Summary({ job, view }: { job: ImportJob; view: JobView }) {
  const l = useL();
  const d = useDb();
  const held = heldOf(d, job.id).filter((h) => h.status === 'held');
  const counts = new Map<HeldReason, number>();
  held.forEach((h) => h.reasons.forEach((r) => counts.set(r, (counts.get(r) ?? 0) + 1)));
  const reasons = [...counts].map(([r, n]) => `${reasonName(r, l)} ${n}`).join(' · ');
  const ready = view.found - view.held;
  return (
    <PageSection
      title={
        view.status === 'partial'
          ? l(
              `Imported ${ready} of ${view.found}; ${view.held} held`,
              `استُورد ${ready} من ${view.found}؛ ${view.held} معلق`,
            )
          : l('Completed', 'اكتمل')
      }
    >
      <Stats label={l('Import summary', 'ملخص الاستيراد')}>
        <Stat label={l('Questions found', 'الأسئلة الموجودة')} value={view.found} />
        <Stat label={l('Ready', 'جاهزة')} value={ready} />
        <Stat
          label={l('Held for review', 'معلقة للمراجعة')}
          value={view.held}
          detail={reasons || undefined}
        />
        <Stat
          label={l('With source answer', 'بإجابة المصدر')}
          value={view.found - (counts.get('missing-answer') ?? 0)}
          detail={l('AI-changed: 0 · Excluded: 0', 'غيّره الذكاء الاصطناعي: 0 · مستبعد: 0')}
        />
      </Stats>
      <div className="proto-actions">
        {view.held > 0 && (
          <Button variant="primary" icon={ClipboardCheck} onClick={() => go('#/imports/quality')}>
            {l(`Review held (${view.held})`, `راجع المعلقة (${view.held})`)}
          </Button>
        )}
        <Button
          icon={Play}
          variant={view.held ? 'secondary' : 'primary'}
          onClick={() => go(`#/library/bank?id=${job.bankId}`)}
        >
          {l('Open the bank', 'افتح البنك')}
        </Button>
      </div>
    </PageSection>
  );
}

function failureText(job: ImportJob, l: L) {
  if (job.note === 'damaged')
    return l(
      'Reading stopped at page 12: the file is damaged after that page. Nothing from this job was saved. Retry uses the same file and settings.',
      'توقفت القراءة عند الصفحة 12: الملف تالف بعدها. لم يُحفظ شيء من هذه المهمة. إعادة المحاولة تستخدم الملف والإعدادات نفسها.',
    );
  return l(
    'The import stopped. Retry uses the same file and settings.',
    'توقف الاستيراد. إعادة المحاولة تستخدم الملف والإعدادات نفسها.',
  );
}

function JobActions({ job, view }: { job: ImportJob; view: JobView }) {
  const l = useL();
  const [cancelling, setCancelling] = useState(false);
  return (
    <div className="proto-actions">
      {view.status === 'failed' && (
        <Button variant="primary" icon={RotateCcw} onClick={() => retryJob(job.id)}>
          {l('Retry', 'أعد المحاولة')}
        </Button>
      )}
      {isActive(view) && (
        <Button variant="quiet" icon={X} onClick={() => setCancelling(true)}>
          {l('Cancel import…', 'ألغِ الاستيراد…')}
        </Button>
      )}
      <ConfirmDialog
        open={cancelling}
        title={l('Cancel this import?', 'إلغاء هذا الاستيراد؟')}
        confirm={l('Cancel import', 'ألغِ الاستيراد')}
        cancel={l('Keep running', 'استمر')}
        tone="danger"
        onConfirm={() => cancelJob(job.id)}
        onClose={() => setCancelling(false)}
      >
        <p>
          {l(
            'Questions already saved stay in the bank. The rest of the book is not read.',
            'تبقى الأسئلة المحفوظة في البنك. لا يُقرأ باقي الكتاب.',
          )}
        </p>
      </ConfirmDialog>
    </div>
  );
}

/** Import job (S-16): stages with real counts, never 100 % before the end, summary at the end. */
export function JobScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const f = useFormat();
  const now = useJobClock();
  const job = useDb().jobs.find((j) => j.id === params.get('id'));
  if (!job) return <StateScreen kind="not-found" />;
  const view = jobView(job, now);
  const finished = view.status === 'done' || view.status === 'partial';
  const retention = finished
    ? l(
        `Original kept until ${f.date(job.startedAt + 7 * 86_400_000)}`,
        `يُحتفظ بالأصل حتى ${f.date(job.startedAt + 7 * 86_400_000)}`,
      )
    : l('Original kept 7 days after the import ends', 'يُحتفظ بالأصل 7 أيام بعد انتهاء الاستيراد');
  return (
    <>
      <PageHeader
        title={job.file}
        description={`${job.bookTitle} (${job.editionYear}) · ${retention}`}
        actions={statusBadge(view, l)}
      />
      {view.status === 'failed' && (
        <Callout icon={CircleX} tone="warning">
          {failureText(job, l)}
        </Callout>
      )}
      <div className="proto-split proto-split--detail">
        <PageSection title={l('Stages', 'المراحل')}>
          <Steps
            label={l('Import stages', 'مراحل الاستيراد')}
            steps={jobSteps(job, view, l, (c) => capabilityText(c as never, l).name)}
          />
          <p className="proto-hint">{progressOf(job, view, l)}</p>
          <JobActions job={job} view={view} />
        </PageSection>
        {finished && <Summary job={job} view={view} />}
      </div>
    </>
  );
}
