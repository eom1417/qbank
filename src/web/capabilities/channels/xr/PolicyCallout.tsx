import type { ReactNode } from 'react';
import type { ShareKind } from '../../../../contracts/sharing.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { ShieldCheck } from '../../../design-system/components/xr/core/icons.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { AnyPolicy } from '../policy-sentences.js';
import { usePolicyLines } from '../use-policy-lines.js';
import { policyLines, receiverLines } from './link-policy.js';

interface PolicyCalloutProps {
  kind: ShareKind;
  policy: AnyPolicy;
  /** The owner's preview names the chosen chapters; receivers see only how many. */
  chapterNames?: readonly string[];
  /** Said before the rules (who shares, as receivers see it). */
  children?: ReactNode;
  label?: string;
  /** The person taking it reads "you"; the owner reads "they". */
  reader?: 'owner' | 'receiver';
}

/**
 * A share's whole policy as the plain sentences its receivers read (DEC-39): the owner sees the
 * same ones before publishing, on the share itself, and the receiver before starting.
 */
export function PolicyCallout(props: PolicyCalloutProps) {
  const { kind, policy, chapterNames, children, label, reader } = props;
  const agent = usePolicyLines(kind, policy, chapterNames).map((line) => line.text);
  const speaker = useI18n();
  const people = reader === 'receiver' ? receiverLines : policyLines;
  const lines = kind === 'agent' ? agent : people(kind, policy, speaker, new Date());
  return (
    <Callout icon={ShieldCheck}>
      {children}
      <ul className="x-policy" aria-label={label}>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Callout>
  );
}
