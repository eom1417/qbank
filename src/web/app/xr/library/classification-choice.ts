import type { Choices } from '../../../capabilities/study/xr/builder-model.js';

type Pickable = { id: string; name: string };

/** Every classification the scope offers, each once, in the order of its level. */
export function classificationsOf({ tags }: Choices): Pickable[] {
  const all = [...tags.systems, ...tags.categories, ...tags.subtopics, ...tags.topics];
  return [...new Map(all.map((tag) => [tag.id, { id: tag.id, name: tag.name }])).values()];
}

/** The one classification chosen, or '' when none or several are. */
export function chosenClassification(choices: Choices): string {
  const subtopics = Object.values(choices.subtopicIds).flat();
  const categories = subtopics.length > 0 ? [] : choices.categoryIds;
  const chosen = [...choices.systemTagIds, ...categories, ...subtopics, ...choices.tagIds];
  const [only, ...more] = new Set(chosen);
  return only !== undefined && more.length === 0 ? only : '';
}

/** Chooses a classification in the group it belongs to; false when the scope has none such. */
export function placeTag(choices: Choices, tagId: string): boolean {
  const { systems, categories, subtopics, topics } = choices.tags;
  const has = (list: readonly { id: string }[]) => list.some((t) => t.id === tagId);
  if (has(systems)) choices.setSystemTagIds([tagId]);
  else if (has(categories)) choices.setCategoryIds([tagId]);
  else if (has(topics)) choices.setTagIds([tagId]);
  else {
    const parents = subtopics.find((s) => s.id === tagId)?.parentIds ?? [];
    if (parents.length === 0) return false;
    choices.setCategoryIds(parents);
    choices.setSubtopicIds(Object.fromEntries(parents.map((p) => [p, [tagId]])));
  }
  return true;
}

/** The select's change: this classification alone, or any with ''. */
export function chooseClassification(choices: Choices, tagId: string) {
  choices.setSystemTagIds([]);
  choices.setCategoryIds([]);
  choices.setSubtopicIds({});
  choices.setTagIds([]);
  if (tagId) placeTag(choices, tagId);
}
