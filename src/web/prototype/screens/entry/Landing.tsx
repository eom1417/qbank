import { Button } from '../../../design-system/components/xr/core/Button.js';
import { QuestionBody } from '../../../design-system/components/xr/study/QuestionBody.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { readOnlySession } from '../../sim/read-only.js';
import { questionById } from '../../sim/sessions.js';

const promises = (l: L) => [
  l(
    'Turns the question books you already own into questions you can study, with the book’s own answers and explanations.',
    'يحوّل كتب الأسئلة التي تملكها إلى أسئلة تدرسها، بإجابات الكتاب وشروحه.',
  ),
  l(
    'Holds anything it could not read with certainty for you to check. It never guesses an answer.',
    'يعلّق ما لم يقرأه بيقين لتراجعه. لا يخمّن إجابة أبدًا.',
  ),
  l(
    'Works without AI. If you want AI help, you choose the provider and each kind of help yourself.',
    'يعمل دون ذكاء اصطناعي. وإن أردت مساعدته فأنت تختار المزوّد ونوع المساعدة.',
  ),
];

/** Landing (S-01): what QBank does and does not do, shown with a real question, then sign in. */
export function Landing() {
  const l = useL();
  return (
    <main className="proto-landing">
      <p className="x-shell-brand">QBank</p>
      <h1 className="proto-headline">
        {l('Study from your own question books', 'ادرس من كتب أسئلتك')}
      </h1>
      <ul className="proto-policy">
        {promises(l).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="proto-actions">
        <Button variant="primary" onClick={() => go('#/sign-in?mode=up')}>
          {l('Create account', 'أنشئ حسابًا')}
        </Button>
        <Button onClick={() => go('#/sign-in')}>{l('Sign in', 'تسجيل الدخول')}</Button>
        <Button variant="quiet" onClick={() => go('#/help')}>
          {l('Help', 'المساعدة')}
        </Button>
      </div>
      <div className="proto-sample" inert={true}>
        <QuestionBody
          session={readOnlySession(questionById('sim-neuro-12'))}
          onOpenMedia={() => undefined}
        />
      </div>
      <p className="proto-hint">
        {l(
          'Your books, notes and results are private to you. You decide what to share and with whom.',
          'كتبك وملاحظاتك ونتائجك خاصة بك. أنت تقرر ما تشاركه ومع من.',
        )}
      </p>
    </main>
  );
}
