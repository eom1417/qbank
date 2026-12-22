import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  Highlight,
  HighlightChangeRequest,
  HighlightsResponse,
  NewHighlightRequest,
} from '../../../contracts/study-tools.js';
import type { HighlightView } from './highlight-context.js';
import {
  caretOffset,
  nativeHighlights,
  paintHighlights,
  selectionTarget,
  type HighlightTarget,
} from './highlight-dom.js';
import { highlightAt } from './rich-text.js';

/** Where one item's highlights are kept; the caller decides which item (a session's). */
export interface HighlightApi {
  load(): Promise<HighlightsResponse>;
  add(highlight: NewHighlightRequest): Promise<HighlightsResponse>;
  remove(id: string): Promise<void>;
  /** A new colour or range for one highlight. */
  change(id: string, change: HighlightChangeRequest): Promise<HighlightsResponse>;
}

/** The last selection inside the question's text: a tap on the tool may collapse it (touch). */
function usePendingSelection(key: string) {
  const [pending, setPending] = useState<HighlightTarget | null>(null);
  useEffect(() => {
    setPending(null);
    const track = () => {
      const target = selectionTarget();
      if (target) setPending(target);
    };
    document.addEventListener('selectionchange', track);
    return () => document.removeEventListener('selectionchange', track);
  }, [key]);
  return { pending, setPending };
}

/**
 * The learner's highlights on the item shown (STU-04): loaded per item, added from the current
 * selection, removed by a tap on one. `key` changes when the item or what it shows changes.
 */
export function useHighlights(api: HighlightApi | null, key: string) {
  const [list, setList] = useState<Highlight[]>([]);
  const [failed, setFailed] = useState(false);
  const { pending, setPending } = usePendingSelection(key);
  const native = nativeHighlights();
  useEffect(() => {
    setList([]);
    if (api)
      api.load().then(
        (loaded) => setList(loaded.highlights),
        () => setFailed(true),
      );
  }, [api, key]);
  useEffect(() => (native ? paintHighlights(list) : undefined), [native, list, key]);
  const save = useCallback((work: Promise<HighlightsResponse>) => {
    setFailed(false);
    work.then(
      (saved) => setList(saved.highlights),
      () => setFailed(true),
    );
  }, []);
  const add = () => {
    if (!api || !pending) return;
    save(api.add(pending));
    setPending(null);
    window.getSelection()?.removeAllRanges();
  };
  const view = useMemo<HighlightView>(() => {
    const tap = (field: string) => {
      const offset = caretOffset(field);
      const hit = offset === null ? undefined : highlightAt(list, field, offset);
      if (!api || !hit) return false;
      setPending(null);
      setList(list.filter((h) => h.id !== hit.id));
      save(api.remove(hit.id).then(api.load));
      return true;
    };
    return { marksOf: (field) => list.filter((h) => h.field === field), native, tap };
  }, [api, list, native, setPending, save]);
  return { view, canAdd: pending !== null, add, failed };
}
