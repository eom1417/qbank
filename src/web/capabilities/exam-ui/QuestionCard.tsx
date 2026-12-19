import type { ReactNode } from 'react';
import {
  Card,
  ChoiceList,
  Grid,
  Stack,
  ZoomableImage,
  type Choice,
} from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import type { CardChoice } from './choices.js';
import { RichText } from './RichText.js';

/** What a question card shows of a question, whoever serves it. */
interface CardQuestion {
  stem: string;
  pictureIds: readonly string[];
  /** Pictures shown with each option, by its letter (M34). */
  optionPictureIds: Readonly<Record<string, readonly string[]>>;
  /** The case several questions share, shown in full with each of them (M34, Z8). */
  case: { text: string; pictures: readonly string[] } | null;
  multiSelect: boolean;
}

interface QuestionCardProps {
  question: CardQuestion;
  /** Where each picture is shown from; null while it is still on its way. */
  pictureUrl(id: string): string | null;
  /** The options as this mode may show them (marked only once the answer is known). */
  choices: readonly CardChoice[];
  selected: readonly string[];
  disabled: boolean;
  onChoose(chosen: string[]): void;
  /** Options the learner struck out (STU-05); striking is offered only with `onEliminate`. */
  eliminated?: readonly string[] | undefined;
  onEliminate?: ((letters: string[]) => void) | undefined;
  children?: ReactNode;
}

/** Enlargeable pictures in a grid; the one picture grid of every solving screen (M34). */
export function PictureGrid({
  ids,
  pictureUrl,
}: {
  ids: readonly string[];
  pictureUrl(id: string): string | null;
}) {
  const { t } = useI18n();
  if (ids.length === 0) return null;
  return (
    <Grid>
      {ids.map((id) => {
        const src = pictureUrl(id);
        return src === null ? null : (
          <ZoomableImage key={id} src={src} alt={t('editor.pictures')} zoom={1} />
        );
      })}
    </Grid>
  );
}

/** The card's options for the choice list: letter apart, words laid out and highlightable. */
const toChoices = (choices: readonly CardChoice[], eliminated: readonly string[]): Choice[] =>
  choices.map((c) => ({
    value: c.value,
    letter: c.letter,
    label: c.text.slice(c.from),
    content: <RichText field={`option:${c.value}`} text={c.text} from={c.from} inline />,
    struck: eliminated.includes(c.value),
    mark: c.mark,
    markLabel: c.markLabel,
  }));

/** Striking out an option and restoring it (STU-05): the whole set is sent each time. */
function useStrike(props: QuestionCardProps) {
  const { t } = useI18n();
  const { onEliminate, disabled } = props;
  const eliminated = props.eliminated ?? [];
  if (!onEliminate || disabled) return undefined;
  return {
    label: (choice: Choice) =>
      `${t(choice.struck ? 'study.restore' : 'study.strike')} ${choice.letter ?? choice.value}`,
    onToggle: (value: string) =>
      onEliminate(
        eliminated.includes(value) ? eliminated.filter((l) => l !== value) : [...eliminated, value],
      ),
  };
}

/** A question: its shared case, stem, enlargeable pictures (FR-12-009) and its options. */
export function QuestionCard(props: QuestionCardProps) {
  const { question, pictureUrl, choices, selected, disabled, onChoose, children } = props;
  const { t } = useI18n();
  const strike = useStrike(props);
  const optionPictures = Object.entries(question.optionPictureIds).filter(
    ([, ids]) => ids.length > 0,
  );
  return (
    <Card>
      <Stack>
        {question.case && (
          <Stack>
            <RichText field="case" text={question.case.text} />
            <PictureGrid ids={question.case.pictures} pictureUrl={pictureUrl} />
          </Stack>
        )}
        <RichText field="stem" text={question.stem} />
        <PictureGrid ids={question.pictureIds} pictureUrl={pictureUrl} />
        <ChoiceList
          legend={t('study.choices')}
          choices={toChoices(choices, props.eliminated ?? [])}
          selected={selected}
          multiple={question.multiSelect}
          disabled={disabled}
          onChange={onChoose}
          strike={strike}
        />
        {optionPictures.map(([letter, ids]) => (
          <Stack key={letter}>
            <p>{`${t('study.optionPictures')} ${letter}`}</p>
            <PictureGrid ids={ids} pictureUrl={pictureUrl} />
          </Stack>
        ))}
        {children}
      </Stack>
    </Card>
  );
}
