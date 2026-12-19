import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { SessionMapResponse } from '../../../contracts/study-tools.js';
import type { ItemResponse } from '../../../contracts/study.js';
import {
  Alert,
  Button,
  Card,
  ConfirmButton,
  Row,
  Stack,
  Subtitle,
} from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { CheckSummary } from '../exam-ui/CheckSummary.js';
import { ExamMap } from '../exam-ui/ExamMap.js';
import { finishStudy } from './api.js';
import { fetchSessionMap } from './tools-api.js';

/** The session's map, refreshed whenever the item shown changes (answer, flag, move). */
function useSessionMap(sessionId: string, item: ItemResponse) {
  const key = `${item.position}:${item.solution ? 1 : 0}:${item.flagged ? 1 : 0}`;
  const [items, setItems] = useState<SessionMapResponse['items']>([]);
  useEffect(() => {
    let live = true;
    fetchSessionMap(sessionId).then(
      (map) => live && setItems(map.items),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [sessionId, key]);
  return items;
}

/**
 * The Tutor map and the review before finishing (NAV-02, NAV-03): counts, a warning for
 * unanswered questions, the map to go back to any of them, then a deliberate finish.
 * Sending one answer is never finishing the session.
 */
export function TutorFinish(props: {
  sessionId: string;
  item: ItemResponse;
  onGo(position: number): void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [reviewing, setReviewing] = useState(false);
  const items = useSessionMap(props.sessionId, props.item);
  const finish = useAction(async () => {
    await finishStudy(props.sessionId);
    void navigate(`/study/sessions/${props.sessionId}/summary`);
  });
  const go = (position: number) => {
    setReviewing(false);
    props.onGo(position);
  };
  const map = <ExamMap items={items} current={props.item.position} canGo={() => true} onGo={go} />;
  if (!reviewing)
    return (
      <Stack>
        {map}
        <Button variant="ghost" onClick={() => setReviewing(true)}>
          {t('study.finish')}
        </Button>
      </Stack>
    );
  return (
    <Card>
      <Stack>
        <Subtitle>{t('study.finish.review')}</Subtitle>
        <CheckSummary items={items} />
        {map}
        {finish.error && <Alert tone="error">{t(finish.error)}</Alert>}
        <Row>
          <Button variant="secondary" onClick={() => setReviewing(false)}>
            {t('study.finish.back')}
          </Button>
          <ConfirmButton
            label={t('study.finish')}
            confirmLabel={t('study.finish.confirm')}
            busy={finish.busy}
            onConfirm={() => void finish.run()}
          />
        </Row>
      </Stack>
    </Card>
  );
}
