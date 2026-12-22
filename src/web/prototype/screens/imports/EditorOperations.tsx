import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { ProgressUnknown } from '../../../design-system/components/xr/core/Feedback.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { providerName, useDb } from '../../sim/db.js';
import type { Editable } from '../../sim/editing.js';
import { useNet } from '../SessionScreen.js';
import { OPERATIONS, opName, opWhat, unavailable, type OperationId } from './operations.js';

function Ask(props: { picked: OperationId | null; onRun(id: OperationId): void; onClose(): void }) {
  const l = useL();
  const { picked } = props;
  if (!picked) return null;
  return (
    <ConfirmDialog
      open
      title={opName(picked, l)}
      confirm={opName(picked, l)}
      cancel={l('Cancel', 'إلغاء')}
      onConfirm={() => props.onRun(picked)}
      onClose={props.onClose}
    >
      <p>{opWhat(picked, l)}</p>
    </ConfirmDialog>
  );
}

interface Props {
  e: Editable;
  onDone(id: OperationId): void;
}

/**
 * The six repair operations side by side, each with one sentence on what it changes, so they
 * are never confused. Each asks before it runs.
 */
export function EditorOperations({ e, onDone }: Props) {
  const l = useL();
  const d = useDb();
  const net = useNet();
  const [picked, setPicked] = useState<OperationId | null>(null);
  const [running, setRunning] = useState<OperationId | null>(null);
  const aiOn = providerName(d.ai) !== null && d.ai.capabilities.correction;
  const run = (id: OperationId) => {
    setRunning(id);
    window.setTimeout(() => {
      setRunning(null);
      onDone(id);
    }, net.latency * 2);
  };
  const aside = (id: OperationId, blocked: string | null) =>
    running === id ? (
      <ProgressUnknown label={l('Running…', 'قيد التشغيل…')} />
    ) : (
      <Button
        size="compact"
        disabled={blocked !== null || running !== null}
        onClick={() => setPicked(id)}
      >
        {l('Run…', 'شغّل…')}
      </Button>
    );
  return (
    <PageSection title={l('Operations', 'العمليات')}>
      <Rows label={l('Operations', 'العمليات')}>
        {OPERATIONS.map((id) => {
          const blocked = unavailable(id, e, aiOn, l);
          return (
            <Row
              key={id}
              title={opName(id, l)}
              meta={blocked ?? opWhat(id, l)}
              aside={aside(id, blocked)}
            />
          );
        })}
      </Rows>
      <Ask picked={picked} onRun={run} onClose={() => setPicked(null)} />
    </PageSection>
  );
}
