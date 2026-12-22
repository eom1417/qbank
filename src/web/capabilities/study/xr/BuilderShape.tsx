import type { MixShares } from '../../../../contracts/study.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Info } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { TimingKind } from '../exam-timing.js';
import {
  chooseKind,
  countsWith,
  kindChoiceOf,
  KINDS,
  mixTotal,
  type KindChoice,
  type Setup,
} from './builder-model.js';

const TIMINGS: readonly TimingKind[] = ['none', 'total', 'per_question'];

/** An exam's timing and its amount; per-question timing is forward only (FR-13-002…005). */
function ExamTiming({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const timings = TIMINGS.map((k) => ({ value: k, label: t(`xr.build.timing.${k}`) }));
  return (
    <>
      <Segmented<TimingKind>
        label={t('xr.build.timing')}
        value={setup.timing}
        segments={timings}
        onChange={setup.setTiming}
      />
      {setup.timing !== 'none' && (
        <TextField
          type="number"
          label={t(setup.timing === 'total' ? 'xr.build.minutes' : 'xr.build.seconds')}
          value={String(setup.amount)}
          onChange={(value) => setup.setAmount(Number(value))}
        />
      )}
      {setup.timing === 'per_question' && <Callout icon={Info}>{t('xr.build.forward')}</Callout>}
    </>
  );
}

/** 1 · Mode and length. */
export function ShapeSection({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const modes = [
    { value: 'tutor' as const, label: t('xr.build.tutor') },
    { value: 'exam' as const, label: t('xr.build.exam') },
  ];
  const counts = countsWith(setup.size).map((c) => ({ value: c, label: c }));
  return (
    <PageSection title={t('xr.build.shape')}>
      <div className="x-form">
        <Segmented<'tutor' | 'exam'>
          label={t('xr.build.mode')}
          value={setup.mode}
          segments={modes}
          onChange={setup.setMode}
        />
        {setup.mode === 'exam' && <ExamTiming setup={setup} />}
        <span className="x-field-label">{t('xr.build.count')}</span>
        <Segmented
          label={t('xr.build.count')}
          value={String(setup.size)}
          segments={counts}
          onChange={(count) => setup.setSize(Number(count))}
        />
      </div>
    </PageSection>
  );
}

/** 4 · Which questions; a kind other than all can be narrowed to only the favourites. */
export function KindSection({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const choice = kindChoiceOf(setup);
  const narrows = setup.kind !== 'random';
  const kinds = KINDS.map((k) => ({ value: k, label: t(`xr.build.kind.${k}`) }));
  return (
    <PageSection title={t('xr.build.questions')}>
      <div className="x-form">
        <Segmented<KindChoice>
          label={t('xr.build.questions')}
          value={choice}
          segments={kinds}
          onChange={(next) => chooseKind(setup, next)}
        />
        {narrows && (
          <Checkbox
            label={t('xr.build.favourites')}
            checked={setup.favoritesOnly}
            onChange={setup.setFavoritesOnly}
          />
        )}
      </div>
    </PageSection>
  );
}

const PARTS: readonly (keyof MixShares)[] = ['new', 'weak', 'due'];

/** Smart Mix shares (FR-14-007): they must total 100; the ready groups come from the server. */
export function MixSection({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const total = mixTotal(setup.shares);
  return (
    <PageSection title={t('xr.build.kind.smart_mix')}>
      <div className="x-form">
        {PARTS.map((key) => (
          <TextField
            key={key}
            type="number"
            label={t(`xr.build.mix.${key}`)}
            value={String(setup.shares[key])}
            onChange={(value) => setup.setShares({ ...setup.shares, [key]: Number(value) })}
          />
        ))}
        {total !== 100 && <p className="x-hint">{fill(t('xr.build.mix.total'), { n: total })}</p>}
        {setup.groups && <p className="x-hint">{fill(t('xr.build.mix.ready'), setup.groups)}</p>}
      </div>
    </PageSection>
  );
}
