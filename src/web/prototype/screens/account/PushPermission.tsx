import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Badge, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { BellRing, Check } from '../../../design-system/components/xr/core/icons.js';
import { useL } from '../../l10n.js';
import { useDb } from '../../sim/db.js';
import { dismissPrompt, setGoal } from '../../sim/account-actions.js';

function Denied() {
  const l = useL();
  return (
    <div className="proto-form">
      <Badge tone="warning">{l('Notifications blocked', 'الإشعارات محظورة')}</Badge>
      <p className="proto-hint">
        {l(
          'To get reminders, allow notifications for this site in your browser settings. On iPhone and iPad, add QBank to the Home Screen first, then allow notifications in Settings › Notifications › QBank.',
          'لتصلك التذكيرات، اسمح بالإشعارات لهذا الموقع من إعدادات المتصفح. على iPhone وiPad أضف QBank إلى الشاشة الرئيسية أولًا ثم اسمح بالإشعارات من الإعدادات › الإشعارات › QBank.',
        )}
      </p>
      <Button size="compact" onClick={() => setGoal({ push: 'default' })}>
        {l('I changed it · check again', 'غيّرته · تحقق مجددًا')}
      </Button>
    </div>
  );
}

/** Permission flow: explain first, then the (simulated) browser prompt, then a test reminder. */
export function PushPermission() {
  const l = useL();
  const g = useDb().goal;
  const [asking, setAsking] = useState(false);
  if (g.push === 'denied') return <Denied />;
  if (g.push === 'granted')
    return (
      <div className="proto-actions">
        <Badge tone="success">{l('Notifications allowed', 'الإشعارات مسموحة')}</Badge>
        <Button size="compact" icon={BellRing} onClick={() => setGoal({ testSent: true })}>
          {l('Send a test reminder', 'أرسل تذكيرًا تجريبيًا')}
        </Button>
        {g.testSent && (
          <InlineStatus tone="quiet" icon={Check}>
            {l('Test sent (simulated)', 'أُرسل التجريبي (محاكاة)')}
          </InlineStatus>
        )}
      </div>
    );
  return (
    <div className="proto-form">
      <p className="proto-hint">
        {l(
          'Reminders arrive as notifications at the times above. Your browser will ask for permission next.',
          'تصل التذكيرات كإشعارات في الأوقات أعلاه. سيطلب المتصفح الإذن بعد ذلك.',
        )}
      </p>
      <Button icon={BellRing} onClick={() => setAsking(true)}>
        {l('Turn on reminders', 'فعّل التذكيرات')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={l('Simulated browser prompt', 'نافذة متصفح محاكاة')}
        confirm={l('Allow', 'اسمح')}
        cancel={l('Block', 'احظر')}
        onConfirm={() => setGoal({ push: 'granted' })}
        onClose={() => {
          setAsking(false);
          dismissPrompt();
        }}
      >
        <p>{l('“QBank” wants to send notifications.', '«QBank» يريد إرسال إشعارات.')}</p>
      </ConfirmDialog>
    </div>
  );
}
