import { useMemo } from 'react';
import type { ItemResponse } from '../../../contracts/study.js';
import { useHighlights } from '../exam-ui/use-highlights.js';
import { highlightsOf } from './tools-api.js';

/** The learner's highlights on the session item shown; reloaded when its solution shows. */
export function useItemHighlights(sessionId: string, item: ItemResponse | null) {
  const position = item?.position ?? -1;
  const api = useMemo(
    () => (position < 0 ? null : highlightsOf(sessionId, position)),
    [sessionId, position],
  );
  return useHighlights(api, `${position}:${item?.solution ? 'shown' : 'hidden'}`);
}
