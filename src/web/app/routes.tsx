import type { ReactNode } from 'react';
import {
  createBrowserRouter,
  generatePath,
  Navigate,
  useParams,
  type RouteObject,
} from 'react-router';
import { Home, Private, Public } from './route-guards.js';
import { Landing } from '../capabilities/about/xr/Landing.js';
import { XrLegal } from '../capabilities/about/xr/XrLegal.js';
import { InsightsScreen } from '../capabilities/analytics/xr/InsightsScreen.js';
import { XrChannels } from '../capabilities/channels/xr/XrChannels.js';
import { OutboxScreen } from '../capabilities/devtools/OutboxScreen.js';
import { XrHelpScreen } from '../capabilities/help/xr/HelpScreen.js';
import { PasswordOnly } from '../capabilities/identity/PasswordOnly.js';
import { XrForgotPassword, XrResetPassword } from '../capabilities/identity/xr/XrPasswordReset.js';
import { XrSignIn } from '../capabilities/identity/xr/XrSignIn.js';
import { XrSignUp } from '../capabilities/identity/xr/XrSignUp.js';
import { Classification } from '../capabilities/library/xr/classification/Classification.js';
import { LibraryIndex } from '../capabilities/library/xr/LibraryIndex.js';
import { XrOperator } from '../capabilities/operator/xr/XrOperator.js';
import { XrExport } from '../capabilities/portability/xr/XrExport.js';
import { XrProviders } from '../capabilities/providers/xr/XrProviders.js';
import { XrTopicCards } from '../capabilities/review/xr/XrTopicCards.js';
import { EditorScreen } from '../capabilities/sources/xr/EditorScreen.js';
import { ImportCenter } from '../capabilities/sources/xr/ImportCenter.js';
import { JobScreen } from '../capabilities/sources/xr/JobScreen.js';
import { QualityScreen } from '../capabilities/sources/xr/QualityScreen.js';
import { InviteScreen } from '../capabilities/study/xr/InviteScreen.js';
import { Results } from '../capabilities/study/xr/Results.js';
import { RoundScreen } from '../capabilities/study/xr/RoundScreen.js';
import { StudyBuilder } from '../capabilities/study/xr/StudyBuilder.js';
import { AppShell } from './AppShell.js';
import { BankScreen } from './xr/library/BankScreen.js';
import { QuestionBrowser } from './xr/library/QuestionBrowser.js';
import { QuestionDetail } from './xr/library/QuestionDetail.js';
import { SharedBank } from './xr/library/SharedBank.js';
import { SharedQuestion } from './xr/library/SharedQuestion.js';
import { XrSettings } from './xr/settings/XrSettings.js';
import { SharingScreen } from './xr/sharing/SharingScreen.js';
import { StateScreen, XrRouteError } from './xr/states/StateScreen.js';
import { StudyHub } from './xr/study/StudyHub.js';
import { Welcome } from './xr/welcome/Welcome.js';
import { XrStudy, XrTake } from './xr/XrStudy.js';

/** A signed-in page. */
function own(path: string, element: ReactNode): RouteObject {
  return { path, element: <Private>{element}</Private> };
}

/** An earlier address kept working: it goes to where that page lives now (same parameters). */
function Moved({ to }: { to: string }) {
  const params = useParams();
  return <Navigate replace={true} to={generatePath(to, params)} />;
}

function moved(path: string, to: string): RouteObject {
  return own(path, <Moved to={to} />);
}

const studyRoutes: RouteObject[] = [
  own('/study', <StudyBuilder />),
  own('/study/history', <StudyHub />),
  own('/study/rounds', <StudyHub tab="rounds" />),
  own('/study/rounds/:id/:kind', <RoundScreen />),
  own('/study/invites', <StudyHub tab="invitations" />),
  own('/study/invites/:id', <InviteScreen />),
  own('/study/sessions/:id', <XrStudy mode="tutor" />),
  own('/exam/sessions/:id', <XrStudy mode="exam" />),
  own('/study/sessions/:id/summary', <Results />),
  moved('/study/plan', '/study'),
  moved('/exam/sessions/:id/check', '/exam/sessions/:id'),
];

const libraryRoutes: RouteObject[] = [
  own('/library', <LibraryIndex />),
  own('/library/questions', <QuestionBrowser />),
  own('/library/classification', <Classification />),
  own('/library/shared/:bankId', <SharedBank />),
  own('/library/shared/:bankId/questions/:id', <SharedQuestion />),
  own('/library/:bankId', <BankScreen />),
  own('/search', <QuestionBrowser />),
  own('/questions/:id', <QuestionDetail />),
  own('/questions/:id/edit', <EditorScreen />),
  own('/sharing', <SharingScreen />),
  own('/banks/:bankId/channels', <XrChannels />),
  own('/banks/:bankId/topics', <XrTopicCards />),
  own('/banks/:bankId/export', <XrExport />),
  moved('/banks/:bankId', '/library/:bankId'),
  moved('/questions/:id/read', '/questions/:id'),
  moved('/banks/:bankId/review', '/imports/quality'),
  moved('/banks/:bankId/duplicates', '/imports/quality?tab=duplicates'),
  moved('/banks/:bankId/import', '/imports'),
];

const accountRoutes: RouteObject[] = [
  own('/imports', <ImportCenter />),
  own('/imports/quality', <QualityScreen />),
  own('/imports/:id', <JobScreen />),
  own('/analytics', <InsightsScreen />),
  own('/settings', <XrSettings />),
  own('/settings/providers', <XrProviders />),
  own('/operator', <XrOperator />),
  own('/welcome', <Welcome />),
  { path: '/help', element: <XrHelpScreen /> },
];

const visitorRoutes: RouteObject[] = [
  { path: '/', element: <Home /> },
  { path: '/about', element: <Landing /> },
  { path: '/sign-in', element: <Public>{<XrSignIn />}</Public> },
  { path: '/sign-up', element: <Public>{<XrSignUp />}</Public> },
  {
    path: '/forgot-password',
    element: <PasswordOnly>{<Public>{<XrForgotPassword />}</Public>}</PasswordOnly>,
  },
  { path: '/reset-password', element: <PasswordOnly>{<XrResetPassword />}</PasswordOnly> },
  { path: '/terms', element: <XrLegal page="terms" /> },
  { path: '/privacy', element: <XrLegal page="privacy" /> },
  { path: '/dev/outbox', element: <OutboxScreen /> },
  { path: '*', element: <StateScreen kind="not-found" /> },
];

export const router = createBrowserRouter([
  // A shared exam or practice (DEC-39): people without an account, outside the app's shell.
  {
    path: '/t/:token',
    element: <XrTake />,
    errorElement: <XrRouteError />,
  },
  {
    element: <AppShell />,
    errorElement: <XrRouteError />,
    children: [...visitorRoutes, ...studyRoutes, ...libraryRoutes, ...accountRoutes],
  },
]);
