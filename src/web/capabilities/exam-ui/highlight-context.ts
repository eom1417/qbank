import { createContext, useContext } from 'react';
import type { Span } from './rich-text.js';

/** What the question's text needs to show the learner's highlights (STU-04). */
export interface HighlightView {
  /** The highlights of one field ('stem', 'case', 'option:A', 'explanation'). */
  marksOf(field: string): readonly Span[];
  /** True when the browser paints them (CSS Custom Highlight API); else `<mark>` segments. */
  native: boolean;
  /** A tap at the caret in this field; true when it removed a highlight there. */
  tap(field: string): boolean;
}

const NONE: HighlightView = { marksOf: () => [], native: true, tap: () => false };

export const HighlightContext = createContext<HighlightView>(NONE);

export const useHighlightView = () => useContext(HighlightContext);
