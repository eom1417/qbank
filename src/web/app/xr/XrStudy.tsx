import { StudyWorkspaceScreen } from '../../capabilities/study/StudyWorkspaceScreen.js';
import { XrTakeApp } from '../../capabilities/take/xr/XrTakeApp.js';
import { useReadingPrefs, XrRoot } from './XrRoot.js';

/** The study workspace with the account's reading preferences (only inside XrRoot). */
export function XrStudy({ mode }: { mode: 'tutor' | 'exam' }) {
  const { prefs, change } = useReadingPrefs();
  return <StudyWorkspaceScreen mode={mode} reading={{ prefs, onPrefs: change }} />;
}

function XrTakeInRoot() {
  const { prefs, change } = useReadingPrefs();
  return <XrTakeApp reading={{ prefs, onPrefs: change }} />;
}

/**
 * A shared link's page, `/t/:token`. It lives outside the app shell, so it brings its own root
 * (tokens, workspace words, reading preferences).
 */
export function XrTake() {
  return (
    <XrRoot>
      <XrTakeInRoot />
    </XrRoot>
  );
}
