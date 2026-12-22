import { useCallback, useMemo, type ComponentType, type ReactNode } from 'react';
import { useParams } from 'react-router';
import type {
  TakeLandingResponse,
  TakeResultResponse,
  TakeStateResponse,
} from '../../../contracts/take.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';
import { attemptApi, type AttemptApi, type StartInput } from './api.js';
import { TakeExam } from './TakeExam.js';
import { useAttempt } from './use-attempt.js';
import { useTake } from './use-take.js';

/** How one experience shows each step of the page; the steps themselves are the server's. */
export interface TakeViews {
  Frame: ComponentType<{ children: ReactNode }>;
  Failed: ComponentType<{ error: MessageKey; retry(): void }>;
  Loading: ComponentType;
  Landing: ComponentType<{
    landing: TakeLandingResponse;
    onStart(input: StartInput): Promise<void>;
  }>;
  Result: ComponentType<{ api: Pick<AttemptApi, 'picture'>; result: TakeResultResponse }>;
}

/** The attempt, until it ends; then its result replaces it. */
function AttemptView({
  token,
  first,
  onResult,
}: {
  token: string;
  first: TakeStateResponse;
  onResult(token: string, result: TakeResultResponse): void;
}) {
  const ended = useCallback(
    (result: TakeResultResponse) => onResult(token, result),
    [onResult, token],
  );
  return <TakeExam attempt={useAttempt(token, first, ended)} />;
}

/** The handed-in attempt's result; its pictures come with the attempt token. */
function ResultView(props: { views: TakeViews; token: string; result: TakeResultResponse }) {
  const { token, views } = props;
  const api = useMemo(() => attemptApi(token), [token]);
  return <views.Result api={api} result={props.result} />;
}

/** What the link shows now: an error to retry, the rules, the attempt or the result. */
function TakeBody({ take, views }: { take: ReturnType<typeof useTake>; views: TakeViews }) {
  const { entry, error } = take;
  if (error) return <views.Failed error={error} retry={take.retry} />;
  if (!entry) return <views.Loading />;
  if (entry.phase === 'landing')
    return <views.Landing landing={entry.landing} onStart={take.start} />;
  if (entry.phase === 'result')
    return <ResultView views={views} token={entry.token} result={entry.result} />;
  return <AttemptView token={entry.token} first={entry.state} onResult={take.showResult} />;
}

/**
 * The page behind a shared exam or practice link, `/t/:token` (M30, DEC-39): anyone with the
 * link opens it with no account, sees the rules, and answers under the share's policy.
 */
export function TakePage({ views }: { views: TakeViews }) {
  const link = useParams()['token'] ?? '';
  return (
    <views.Frame>
      <TakeBody take={useTake(link)} views={views} />
    </views.Frame>
  );
}
