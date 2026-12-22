import { useSearchParams } from 'react-router';
import { fetchTags } from '../../../capabilities/library/taxonomy-api.js';
import {
  collectionFilter,
  isCollection,
  NO_FILTER,
} from '../../../capabilities/library/xr/browse-model.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { QuestionTable } from './QuestionTable.js';

const TITLES = {
  flagged: 'xr.lib.flagged',
  favourites: 'xr.lib.favourites',
  notes: 'xr.lib.notes',
  unclassified: 'xr.lib.unclassified',
} as const;

/** The classification's name for a `tag` link. */
function useTagName(tagId: string | null) {
  const { state } = useQuery(fetchTags);
  if (!tagId || state.status !== 'ready') return undefined;
  return state.data.tags.find((tag) => tag.id === tagId)?.name;
}

/**
 * Question browser (S-07) and the collections (Flagged, Favourites, Notes, Unclassified):
 * `?collection=`, `?tag=` (a classification) and `?bank=` preset what a link opens.
 */
export function QuestionBrowser() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const collection = params.get('collection');
  const tagId = params.get('tag');
  const bankId = params.get('bank') ?? '';
  const tagName = useTagName(tagId);
  const named = isCollection(collection) ? t(TITLES[collection]) : undefined;
  const title = named ?? tagName ?? t('xr.qb.title');
  const initial = { ...(tagId ? NO_FILTER : collectionFilter(collection)), bankId };
  const preset = { tagId, untagged: collection === 'unclassified' };
  return (
    <>
      <PageHeader title={title} description={t('xr.qb.private')} />
      <QuestionTable key={params.toString()} initial={initial} preset={preset} />
    </>
  );
}
