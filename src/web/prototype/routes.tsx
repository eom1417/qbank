import type { ReactNode } from 'react';
import { HelpScreen } from './screens/account/HelpScreen.js';
import { SettingsScreen } from './screens/account/SettingsScreen.js';
import { InviteScreen } from './screens/entry/InviteScreen.js';
import { HomeScreen } from './screens/HomeScreen.js';
import { EditorScreen } from './screens/imports/EditorScreen.js';
import { ImportCenter } from './screens/imports/ImportCenter.js';
import { JobScreen } from './screens/imports/JobScreen.js';
import { QualityScreen } from './screens/imports/QualityScreen.js';
import { InsightsScreen } from './screens/insights/InsightsScreen.js';
import { NavigatorLab, TypeLab } from './screens/LabScreens.js';
import { BankScreen } from './screens/library/BankScreen.js';
import { Classification } from './screens/library/Classification.js';
import { LibraryIndex } from './screens/library/LibraryIndex.js';
import { QuestionBrowser } from './screens/library/QuestionBrowser.js';
import { QuestionDetail } from './screens/library/QuestionDetail.js';
import { SharingScreen } from './screens/library/SharingScreen.js';
import { OperatorScreen } from './screens/operator/OperatorScreen.js';
import { Builder } from './screens/study/Builder.js';
import { Results } from './screens/study/Results.js';
import { RoundScreen } from './screens/study/RoundScreen.js';
import { StudyHub } from './screens/study/StudyHub.js';

export interface ShellRoute {
  /** The main navigation item this page belongs to. */
  nav: string;
  /** Library owners only; invited learners see the access state instead. */
  owner?: boolean;
  /** Operators only. */
  operator?: boolean;
  render(params: URLSearchParams): ReactNode;
}

const page = (nav: string, render: ShellRoute['render'], owner = false): ShellRoute => ({
  nav,
  render,
  owner,
});

/** Every page inside the app shell. The workspace, states and share-link pages render bare. */
export const ROUTES: Record<string, ShellRoute> = {
  '/': page('home', () => <HomeScreen />),
  '/study': page('study', (p) => <StudyHub params={p} />),
  '/study/new': page('study', () => <Builder />),
  '/results': page('study', (p) => <Results params={p} />),
  '/round': page('study', (p) => <RoundScreen params={p} />),
  '/library': page('library', () => <LibraryIndex />),
  '/library/bank': page('library', (p) => <BankScreen params={p} />),
  '/library/questions': page('library', (p) => <QuestionBrowser params={p} />),
  '/library/question': page('library', (p) => <QuestionDetail params={p} />),
  '/library/classification': page('library', () => <Classification />, true),
  '/library/sharing': page('library', (p) => <SharingScreen params={p} />, true),
  '/imports': page('imports', () => <ImportCenter />, true),
  '/imports/job': page('imports', (p) => <JobScreen params={p} />, true),
  '/imports/quality': page('imports', (p) => <QualityScreen params={p} />, true),
  '/imports/edit': page('imports', (p) => <EditorScreen params={p} />, true),
  '/insights': page('insights', () => <InsightsScreen />),
  '/settings': page('', (p) => <SettingsScreen params={p} />),
  '/help': page('', () => <HelpScreen />),
  '/operator': { nav: '', operator: true, render: () => <OperatorScreen /> },
  '/invite': page('study', (p) => <InviteScreen params={p} />),
  '/lab/navigator': page('', () => <NavigatorLab />),
  '/lab/type': page('', () => <TypeLab />),
};
