import type { ReactNode } from 'react';
import { useSession } from '../../capabilities/identity/session.js';
import { StudyWorkspaceScreen } from '../../capabilities/study/StudyWorkspaceScreen.js';
import { usesNewExperience } from '../../platform/preferences/experience.js';
import { XrTakeApp } from '../../capabilities/take/xr/XrTakeApp.js';
import { useReadingPrefs, XrRoot } from './XrRoot.js';

/** A route's new screen for accounts in the new experience, its classic screen otherwise. */
export function ByExperience({ classic, next }: { classic: ReactNode; next: ReactNode }) {
  const { state, newExperience } = useSession();
  const account = state.status === 'signed-in' ? state.account : null;
  return usesNewExperience(newExperience, account) ? next : classic;
}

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
 * A shared link's page, `/t/:token`, in the new look. It lives outside the app shell, so it
 * brings its own XR root (tokens, workspace words, reading preferences).
 */
export function XrTake() {
  return (
    <XrRoot>
      <XrTakeInRoot />
    </XrRoot>
  );
}
