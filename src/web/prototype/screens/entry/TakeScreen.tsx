import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { CalendarDays, Pause, Ban, Play } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { startSession } from '../../sim/actions.js';
import { change, useDb, type Db } from '../../sim/db.js';
import type { ShareLink } from '../../sim/data-sharing.js';
import { bankQuestions } from '../../sim/library-actions.js';
import { PolicyCard } from '../library/LinkForm.js';

function closedText(link: ShareLink | undefined, l: L) {
  if (!link || link.status === 'ended')
    return {
      icon: Ban,
      title: l('This link is closed', 'هذا الرابط مغلق'),
      body: l('Ask the person who shared it for a new link.', 'اطلب من صاحب الرابط رابطًا جديدًا.'),
    };
  if (link.status === 'paused')
    return {
      icon: Pause,
      title: l('This link is paused', 'هذا الرابط متوقف مؤقتًا'),
      body: l('Its owner paused it. Try again later.', 'أوقفه صاحبه مؤقتًا. حاول لاحقًا.'),
    };
  return {
    icon: CalendarDays,
    title: l('This link is not open yet', 'هذا الرابط لم يُفتح بعد'),
    body: l('Come back when it opens.', 'عد عندما يُفتح.'),
  };
}

function spentText(link: ShareLink, l: L) {
  return {
    icon: Ban,
    title: l('No attempts left', 'لا محاولات متبقية'),
    body: l(
      `This link allows ${link.attempts} per person, and this device has used them.`,
      `يسمح هذا الرابط بعدد ${link.attempts} لكل شخص، وقد استُخدمت على هذا الجهاز.`,
    ),
  };
}

function start(d: Db, link: ShareLink, name: string) {
  const ids = bankQuestions(d, link.bankId)
    .slice(0, link.count)
    .map((c) => c.id);
  // Practice shows each answer at once, so it needs a policy that reveals answers.
  const practice = link.kind === 'practice' && link.reveal === 'answers';
  const config = {
    mode: practice ? ('tutor' as const) : ('exam' as const),
    timing: link.minutes ? ('total' as const) : ('none' as const),
    count: ids.length,
    minutes: link.minutes ?? undefined,
  };
  const title = name ? `${link.title} · ${name}` : link.title;
  change((x) => ({
    ...x,
    links: x.links.map((y) => (y.id === link.id ? { ...y, taken: y.taken + 1 } : y)),
  }));
  go(
    `#/session?id=${startSession({ kind: 'take', title, config, questionIds: ids, linkId: link.id })}`,
  );
}

/** A shared link's landing (S-27): the rules first, an optional name, then Start. No account needed. */
export function TakeScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const d = useDb();
  const link = d.links.find((x) => x.id === params.get('token'));
  const [name, setName] = useState('');
  const used = d.sessions.filter((s) => s.linkId === link?.id).length;
  const spent = link !== undefined && used >= link.attempts;
  if (!link || link.status !== 'active' || spent) {
    const c = spent && link.status === 'active' ? spentText(link, l) : closedText(link, l);
    return (
      <main className="proto-take">
        <EmptyState icon={c.icon} title={c.title} body={c.body} />
      </main>
    );
  }
  const missing = link.askName && !name.trim();
  return (
    <main className="proto-take">
      <h1 className="x-page-title">
        <bdi>{link.title}</bdi>
      </h1>
      <PolicyCard link={link} reader="receiver" />
      {link.askName && (
        <TextField
          label={l('Your name', 'اسمك')}
          hint={l('Shown to the person who shared this link.', 'يظهر لصاحب الرابط.')}
          value={name}
          onChange={setName}
        />
      )}
      <div className="proto-actions">
        <Button
          variant="primary"
          icon={Play}
          disabled={missing}
          onClick={() => start(d, link, name.trim())}
        >
          {l('Start', 'ابدأ')}
        </Button>
      </div>
    </main>
  );
}
