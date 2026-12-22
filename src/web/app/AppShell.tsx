import { XrRoot } from './xr/XrRoot.js';
import { XrShell } from './xr/XrShell.js';

/** QBank's one frame: the new experience's tokens and text, its shell around every page. */
export function AppShell() {
  return (
    <XrRoot>
      <XrShell />
    </XrRoot>
  );
}
