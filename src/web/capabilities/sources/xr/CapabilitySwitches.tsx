import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { Capability } from './import-draft.js';

interface Props<C extends Capability> {
  /** Which capabilities to offer, in their order. */
  of: readonly C[];
  /** False until a connected provider is chosen. */
  available: boolean;
  isOn(c: C): boolean;
  onToggle(c: C, on: boolean): void;
}

/** Every capability as its own switch with what it sends; none depends on another (DEC-48/54). */
export function CapabilitySwitches<C extends Capability>(props: Props<C>) {
  const { of, available, isOn, onToggle } = props;
  const { t } = useI18n();
  return of.map((c) => (
    <Switch
      key={c}
      label={t(`xr.imp.cap.${c}`)}
      hint={t(`xr.imp.cap.${c}.sends`)}
      disabled={!available}
      checked={isOn(c)}
      onChange={(on) => onToggle(c, on)}
    />
  ));
}
