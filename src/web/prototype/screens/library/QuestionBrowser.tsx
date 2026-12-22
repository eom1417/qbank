import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { collectionFilter } from '../../sim/browse.js';
import { useDb } from '../../sim/db.js';
import { QuestionTable } from './QuestionTable.js';

/** Question browser (S-07) and the collections (Flagged, Favourites, Notes, Unclassified). */
export function QuestionBrowser({ params }: { params: URLSearchParams }) {
  const l = useL();
  const collection = params.get('collection');
  const titles: Record<string, string> = {
    flagged: l('Flagged', 'المعلَّمة'),
    favourites: l('Favourites', 'المفضلة'),
    notes: l('Notes', 'الملاحظات'),
    unclassified: l('Unclassified', 'غير مصنفة'),
  };
  const tag = params.get('tag');
  const tagName = useDb().tags.find((t) => t.id === tag)?.name;
  const title = (collection && titles[collection]) || tagName || l('Questions', 'الأسئلة');
  const initial = tag ? { ...collectionFilter(null), system: tag } : collectionFilter(collection);
  const description = l('Your marks and notes are private to you.', 'علاماتك وملاحظاتك خاصة بك.');
  return (
    <>
      <PageHeader title={title} description={description} />
      <QuestionTable key={`${collection ?? ''}-${tag ?? ''}`} initial={initial} />
    </>
  );
}
