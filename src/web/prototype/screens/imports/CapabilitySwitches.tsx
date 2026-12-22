import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { useL } from '../../l10n.js';
import { CAPABILITIES, type Capability } from '../../sim/data-imports.js';
import { capabilityText } from './capabilities.js';

interface Props {
  /** False until a connected provider is chosen. */
  available: boolean;
  isOn(c: Capability): boolean;
  onToggle(c: Capability, on: boolean): void;
}

/** Every capability as its own switch with what it sends; none depends on another (DEC-48/54). */
export function CapabilitySwitches({ available, isOn, onToggle }: Props) {
  const l = useL();
  return CAPABILITIES.map((c) => {
    const text = capabilityText(c, l);
    return (
      <Switch
        key={c}
        label={text.name}
        hint={text.sends}
        disabled={!available}
        checked={isOn(c)}
        onChange={(on) => onToggle(c, on)}
      />
    );
  });
}
