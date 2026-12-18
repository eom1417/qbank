import { useCallback } from 'react';
import { Card, Heading, MutedText, NarrowColumn, Subtitle } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { RoundCard } from './RoundCard.js';
import { RoundForm } from './RoundForm.js';
import { fetchRounds } from './rounds-api.js';

/** Weekly shared reviews and monthly assessments with the people one studies with (M45–M46). */
export function RoundsScreen() {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchRounds(), []));
  return (
    <NarrowColumn>
      <Heading>{t('rounds.title')}</Heading>
      <MutedText>{t('rounds.intro')}</MutedText>
      {state.status === 'ready' &&
        state.data.rounds.map((round) => (
          <RoundCard key={round.id} round={round} reload={reload} />
        ))}
      {state.status === 'ready' && state.data.rounds.length === 0 && (
        <MutedText>{t('invites.none')}</MutedText>
      )}
      <Card>
        <Subtitle>{t('rounds.new')}</Subtitle>
        <RoundForm onMade={reload} />
      </Card>
    </NarrowColumn>
  );
}
