/** The shown item's state for the workspace, from what the server sent and local choices. */
import type { ItemResponse } from '../../../../contracts/study.js';
import type {
  Highlight,
  ItemState,
  ToggleState,
} from '../../../design-system/components/xr/study/model.js';

export interface ItemParts {
  item: ItemResponse;
  chosen: string[];
  /** The exam's own session mark (FR-13-009); Tutor has none. */
  mark: ToggleState;
  flag: ToggleState;
  fav: ToggleState;
  note: string;
  highlights: Highlight[];
  reported: boolean;
  locked: boolean;
}

export const idle = (on: boolean): ToggleState => ({ on, status: 'idle' });

export const itemStateOf = (p: ItemParts): ItemState => ({
  chosen: p.chosen,
  eliminated: p.item.eliminated,
  submitted: p.item.solution !== null,
  locked: p.locked,
  flag: p.flag,
  mark: p.mark,
  fav: p.fav,
  note: p.note,
  highlights: p.highlights,
  reported: p.reported,
});
