import type { ReactNode } from 'react';
import { QuestionBody } from '../../../design-system/components/xr/study/QuestionBody.js';
import type { StudySession } from '../../../design-system/components/xr/study/session.js';
import { Attempts } from './DetailSide.js';

/** One question outside a session: the reading column, then the learner's marks and record. */
export function QuestionLayout(props: { id: string; session: StudySession; marks: ReactNode }) {
  return (
    <div className="x-split x-split--detail">
      <div className="x-screen-reading">
        <QuestionBody session={props.session} onOpenMedia={() => undefined} />
      </div>
      <aside className="x-side">
        {props.marks}
        <Attempts id={props.id} />
      </aside>
    </div>
  );
}
