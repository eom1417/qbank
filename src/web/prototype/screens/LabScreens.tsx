import { useMemo, useState } from 'react';
import { Segmented } from '../../design-system/components/xr/core/Segmented.js';
import { PageHeader, PageSection } from '../../design-system/components/xr/shell/AppShell.js';
import { Content } from '../../design-system/components/xr/study/Content.js';
import type { MapCell } from '../../design-system/components/xr/study/model.js';
import { Navigator } from '../../design-system/components/xr/study/Navigator.js';
import { useProtoText, useSettings } from '../settings.js';
import type { SimQuestion } from '../sim/blocks.js';
import { AUTHORED } from '../sim/fixtures.js';

function demoResult(position: number, answered: boolean): MapCell['result'] {
  if (!answered) return undefined;
  return position % 5 === 0 ? 'incorrect' : 'correct';
}

/** Deterministic synthetic states so every size shows answered, flagged, noted and results. */
function demoCells(count: number): MapCell[] {
  const answeredUpTo = Math.floor(count * 0.7);
  return Array.from({ length: count }, (_, position) => {
    const answered = position % 3 !== 2 && answeredUpTo > position;
    return {
      position,
      answered,
      flagged: position % 11 === 4,
      marked: false,
      note: position % 13 === 6,
      locked: false,
      preview: `Simulated question ${position + 1}: a long clinical vignette begins here…`,
      result: demoResult(position, answered),
    };
  });
}

export function NavigatorLab() {
  const t = useProtoText();
  const [size, setSize] = useState('40');
  const [current, setCurrent] = useState(0);
  const cells = useMemo(() => demoCells(Number(size)), [size]);
  const sizes = ['10', '40', '100', '200'].map((value) => ({ value, label: value }));
  return (
    <>
      <PageHeader title={t('navLab')} description={t('simulatedNote')} />
      <PageSection title={t('sizes')}>
        <Segmented label={t('sizes')} value={size} segments={sizes} onChange={setSize} />
        <div className="proto-navlab" key={size}>
          <Navigator
            cells={cells}
            current={current}
            usesMark={false}
            showResults={true}
            onGo={setCurrent}
          />
        </div>
      </PageSection>
    </>
  );
}

const SPECIMENS = [0, 3, 9, 11].flatMap((i) => AUTHORED[i] ?? []);

function Specimen({ q }: { q: SimQuestion }) {
  const { view } = q;
  return (
    <PageSection title={view.source}>
      <div className="proto-specimen">
        {view.case && <Content blocks={view.case.blocks} field="case" lang={view.lang} />}
        <Content blocks={view.stem} field="stem" lang={view.lang} media={view.media} />
        <Content blocks={q.reveal.explanation} field="explanation" lang={view.lang} />
      </div>
    </PageSection>
  );
}

/** OD-2: the candidate typefaces on real-length questions, tables and mixed-direction text. */
export function TypeLab() {
  const t = useProtoText();
  const { settings } = useSettings();
  const arabic = settings.arabicFont === 'noto' ? 'Noto Sans Arabic' : 'IBM Plex Sans Arabic';
  return (
    <>
      <PageHeader title={t('typeLab')} description={`Inter · ${arabic} · ${t('simulatedNote')}`} />
      {SPECIMENS.map((q) => (
        <Specimen key={q.view.id} q={q} />
      ))}
    </>
  );
}
