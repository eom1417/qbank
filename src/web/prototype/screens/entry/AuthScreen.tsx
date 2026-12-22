import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Info, Mail } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useL, type L } from '../../l10n.js';
import { LanguageFields } from '../../ProtoChrome.js';
import { go } from '../../router.js';
import { validEmail } from '../../sim/sharing-actions.js';
import { useNet } from '../SessionScreen.js';

type Mode = 'in' | 'up' | 'reset' | 'pair';
const MIN_PASSWORD = 10;

const titleOf = (mode: Mode, l: L) =>
  ({
    in: l('Sign in', 'تسجيل الدخول'),
    up: l('Create account', 'إنشاء حساب'),
    reset: l('Reset password', 'إعادة تعيين كلمة المرور'),
    pair: l('Pair this device', 'اقرن هذا الجهاز'),
  })[mode];

function problems(mode: Mode, email: string, secret: string, l: L) {
  const badEmail = mode !== 'pair' && !validEmail(email);
  const short = mode === 'up' && secret.length < MIN_PASSWORD;
  const missing = mode !== 'reset' && secret.trim() === '';
  const need = l(
    `Use at least ${MIN_PASSWORD} characters.`,
    `استخدم ${MIN_PASSWORD} أحرف على الأقل.`,
  );
  return {
    email: badEmail
      ? l('Enter an e-mail like name@example.com.', 'أدخل بريدًا مثل name@example.com.')
      : undefined,
    secret: short ? need : missing ? l('This is needed.', 'هذا الحقل مطلوب.') : undefined,
  };
}

function ResetSent({ email }: { email: string }) {
  const l = useL();
  return (
    <Callout icon={Mail}>
      {l(
        `If an account exists for ${email}, a reset link is on its way (simulated).`,
        `إن وُجد حساب للبريد ${email} فسيصله رابط التعيين (محاكاة).`,
      )}
    </Callout>
  );
}

/** Links to the other ways in; the current one is left out. */
function OtherWays({ mode }: { mode: Mode }) {
  const l = useL();
  const ways: Mode[] = ['in', 'up', 'reset', 'pair'];
  return (
    <div className="proto-actions">
      {ways
        .filter((m) => m !== mode)
        .map((m) => (
          <Button key={m} size="compact" variant="quiet" onClick={() => go(`#/sign-in?mode=${m}`)}>
            {titleOf(m, l)}
          </Button>
        ))}
    </div>
  );
}

function Refused() {
  const l = useL();
  return (
    <p className="x-field-error" role="alert">
      {l('Too many attempts. Try again in 1 minute.', 'محاولات كثيرة. أعد المحاولة بعد دقيقة.')}
    </p>
  );
}

function AuthForm({ mode }: { mode: Mode }) {
  const l = useL();
  const net = useNet();
  const [email, setEmail] = useState('');
  const [secret, setSecret] = useState('');
  const [tried, setTried] = useState(false);
  const [state, setState] = useState<'idle' | 'refused' | 'sent'>('idle');
  const found = problems(mode, email, secret, l);
  const errors = tried ? found : { email: undefined, secret: undefined };
  const next = () => {
    setTried(true);
    if (found.email || found.secret) return;
    if (net.takeFailure()) return setState('refused');
    if (mode === 'reset') return setState('sent');
    go(mode === 'up' ? '#/welcome' : '#/');
  };
  const code = mode === 'pair';
  if (state === 'sent') return <ResetSent email={email} />;
  return (
    <div className="proto-form">
      {!code && (
        <TextField
          type="email"
          label={l('E-mail', 'البريد')}
          value={email}
          error={errors.email}
          onChange={setEmail}
        />
      )}
      {mode !== 'reset' && (
        <TextField
          type={code ? 'text' : 'password'}
          label={
            code
              ? l('Code from your other device', 'الرمز من جهازك الآخر')
              : l('Password', 'كلمة المرور')
          }
          value={secret}
          error={errors.secret}
          onChange={setSecret}
        />
      )}
      {state === 'refused' && <Refused />}
      <Button variant="primary" onClick={next}>
        {mode === 'reset' ? l('Send reset link', 'أرسل رابط التعيين') : titleOf(mode, l)}
      </Button>
    </div>
  );
}

/** Sign in, sign up, reset and device pairing (S-02) on one narrow form. */
export function AuthScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const asked = params.get('mode');
  const mode: Mode = asked === 'up' || asked === 'reset' || asked === 'pair' ? asked : 'in';
  return (
    <main className="proto-auth">
      <p className="x-shell-brand">QBank</p>
      <h1 className="x-page-title">{titleOf(mode, l)}</h1>
      <Callout icon={Info}>
        {l(
          'Simulated: nothing is sent or kept. Do not type a real password.',
          'محاكاة: لا يُرسل شيء ولا يُحفظ. لا تكتب كلمة مرور حقيقية.',
        )}
      </Callout>
      <AuthForm key={mode} mode={mode} />
      {(mode === 'in' || mode === 'up') && (
        <Button onClick={() => go(mode === 'up' ? '#/welcome' : '#/')}>
          {l('Continue with Google (simulated)', 'تابع بحساب Google (محاكاة)')}
        </Button>
      )}
      <OtherWays mode={mode} />
      <div className="x-reading">
        <LanguageFields />
      </div>
    </main>
  );
}
