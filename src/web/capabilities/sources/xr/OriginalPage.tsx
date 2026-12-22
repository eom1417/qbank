import type { QuestionResponse } from '../../../../contracts/questions.js';
import type { SourceListResponse } from '../../../../contracts/sources.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Archive } from '../../../design-system/components/xr/core/icons.js';
import { fill } from '../../../platform/i18n/fill.js';
import { bookTitle } from '../book-title.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

export type EditorSource = SourceListResponse['sources'][number] | null;

/** The source page beside the extraction while the original is kept; after that it is gone. */
export function OriginalPage({ q, source }: { q: QuestionResponse; source: EditorSource }) {
  const { t } = useI18n();
  if (!source?.hasOriginal)
    return (
      <EmptyState icon={Archive} title={t('xr.imp.orig.gone')} body={t('xr.imp.orig.gone.body')} />
    );
  const where = fill(t('xr.imp.orig.page'), { n: q.page });
  return (
    <figure className="x-screen-page">
      <img
        src={`/api/sources/${source.id}/pages/${q.page}`}
        alt={fill(t('xr.imp.orig.alt'), { page: where, book: source.fileName })}
      />
      <figcaption className="x-hint">
        <bdi>{`${bookTitle(source.fileName)} · ${where}`}</bdi>
      </figcaption>
    </figure>
  );
}
