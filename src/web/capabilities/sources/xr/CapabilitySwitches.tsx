import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { CAPABILITIES, type Capability } from './import-draft.js';

interface Props {
  /** False until a connected provider is chosen. */
  available: boolean;
  isOn(c: Capability): boolean;
  onToggle(c: Capability, on: boolean): void;
}

/** Every capability as its own switch with what it sends; none depends on another (DEC-48/54). */
export function CapabilitySwitches({ available, isOn, onToggle }: Props) {
  const { t } = useI18n();
  return CAPABILITIES.map((c) => (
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
