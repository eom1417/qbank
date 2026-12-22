import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { PageRegion } from '../../identity/PageRegion.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { legalSections } from '../../../platform/i18n/legal-content.js';
import { useOperatorFill } from '../../identity/mode-copy.js';
import { useSession } from '../../identity/session.js';

/**
 * Terms of use or privacy policy in the new experience (FR-20-005..007): the same text as the
 * classic page, one editorial column like the landing. A server names who runs it (DEC-40).
 */
export function XrLegal({ page }: { page: 'terms' | 'privacy' }) {
  const { t, locale } = useI18n();
  const { mode } = useSession();
  const withOperator = useOperatorFill();
  return (
    <PageRegion className="x-landing">
      <p className="x-shell-brand">{t('app.name')}</p>
      <h1 className="x-page-title">
        {t(page === 'terms' ? 'legal.terms.title' : 'legal.privacy.title')}
      </h1>
      {legalSections(locale, page, mode).map((section) => (
        <PageSection key={section.heading} title={section.heading}>
          <p>{withOperator(section.body)}</p>
        </PageSection>
      ))}
    </PageRegion>
  );
}
