import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { QuestionBody } from '../../../design-system/components/xr/study/QuestionBody.js';
import { PageRegion } from '../../identity/PageRegion.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { landingSample } from './landing-sample.js';

const PROMISES: MessageKey[] = [
  'xr.landing.promise1',
  'xr.landing.promise2',
  'xr.landing.promise3',
];

/**
 * Landing (S-01): what QBank does and does not do, shown with a question from its own sample
 * bank, then sign in. Nothing private is shown here.
 */
export function Landing() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <PageRegion className="x-landing">
      <p className="x-shell-brand">{t('app.name')}</p>
      <h1 className="x-headline">{t('xr.landing.headline')}</h1>
      <ul className="x-policy">
        {PROMISES.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
      <div className="x-actions">
        <Button variant="primary" onClick={() => void navigate('/sign-up')}>
          {t('xr.landing.signUp')}
        </Button>
        <Button onClick={() => void navigate('/sign-in')}>{t('xr.auth.signIn')}</Button>
        <Button variant="quiet" onClick={() => void navigate('/help')}>
          {t('xr.landing.help')}
        </Button>
      </div>
      <div className="x-sample" inert={true}>
        <QuestionBody session={landingSample} onOpenMedia={() => undefined} />
      </div>
      <p className="x-hint">{t('xr.landing.private')}</p>
      <p className="x-hint">
        <a href="/terms">{t('legal.terms.title')}</a> ·{' '}
        <a href="/privacy">{t('legal.privacy.title')}</a>
      </p>
    </PageRegion>
  );
}
