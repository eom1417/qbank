import { StudyWorkspaceScreen } from '../../capabilities/study/StudyWorkspaceScreen.js';
import { useReadingPrefs } from './XrRoot.js';

/** The study workspace with the account's reading preferences (only inside XrRoot). */
export function XrStudy({ mode }: { mode: 'tutor' | 'exam' }) {
  const { prefs, change } = useReadingPrefs();
  return <StudyWorkspaceScreen mode={mode} reading={{ prefs, onPrefs: change }} />;
}
