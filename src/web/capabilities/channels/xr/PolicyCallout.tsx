import type { ReactNode } from 'react';
import type { ShareKind } from '../../../../contracts/sharing.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { ShieldCheck } from '../../../design-system/components/xr/core/icons.js';
import type { AnyPolicy } from '../policy-sentences.js';
import { usePolicyLines } from '../use-policy-lines.js';

interface PolicyCalloutProps {
  kind: ShareKind;
  policy: AnyPolicy;
  /** The owner's preview names the chosen chapters; receivers see only how many. */
  chapterNames?: readonly string[];
  /** Said before the rules (who shares, as receivers see it). */
  children?: ReactNode;
  label?: string;
}

/**
 * A share's whole policy as the plain sentences its receivers read (DEC-39): the owner sees the
 * same ones before publishing, on the share itself, and the receiver before starting.
 */
export function PolicyCallout({ kind, policy, chapterNames, children, label }: PolicyCalloutProps) {
  const lines = usePolicyLines(kind, policy, chapterNames);
  return (
    <Callout icon={ShieldCheck}>
      {children}
      <ul className="x-policy" aria-label={label}>
        {lines.map((line) => (
          <li key={line.id}>{line.text}</li>
        ))}
      </ul>
    </Callout>
  );
}
