import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { SearchField } from '../../../design-system/components/xr/core/Fields.js';
import {
  Check,
  CircleHelp,
  Keyboard,
  Send,
} from '../../../design-system/components/xr/core/icons.js';
import { TextArea } from '../../../design-system/components/xr/core/Inputs.js';
import {
  PageHeader,
  PageSection,
  Row,
  Rows,
} from '../../../design-system/components/xr/shell/AppShell.js';
import { ShortcutsDialog } from '../../../design-system/components/xr/study/StudyDialogs.js';
import { useL } from '../../l10n.js';
import { ARTICLES } from './help-articles.js';

function Articles() {
  const l = useL();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = ARTICLES.filter(
    (x) => !q || `${l(...x.title)} ${l(...x.body)}`.toLowerCase().includes(q),
  );
  return (
    <PageSection title={l('Articles', 'المقالات')}>
      <SearchField
        label={l('Search help', 'ابحث في المساعدة')}
        placeholder={l('Search help', 'ابحث في المساعدة')}
        value={query}
        onChange={setQuery}
      />
      {found.length === 0 ? (
        <EmptyState
          icon={CircleHelp}
          title={l('No article matches', 'لا مقالة مطابقة')}
          body={l(
            'Try another word, or send us a question below.',
            'جرّب كلمة أخرى أو أرسل سؤالك أدناه.',
          )}
        />
      ) : (
        <Rows label={l('Articles', 'المقالات')}>
          {found.map((x) => (
            <Row key={x.id} title={l(...x.title)} meta={l(...x.body)} href={x.href} />
          ))}
        </Rows>
      )}
    </PageSection>
  );
}

function Feedback() {
  const l = useL();
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <PageSection title={l('Send feedback', 'أرسل ملاحظة')}>
      <div className="proto-form">
        <TextArea
          label={l('What happened, or what would help?', 'ماذا حدث، أو ما الذي سيساعد؟')}
          hint={l('Do not include patient details.', 'لا تضمّن بيانات مرضى.')}
          value={text}
          onChange={(t) => {
            setText(t);
            setSent(false);
          }}
        />
        <div className="proto-actions">
          <Button
            icon={Send}
            disabled={!text.trim()}
            onClick={() => {
              setSent(true);
              setText('');
            }}
          >
            {l('Send', 'أرسل')}
          </Button>
          {sent && (
            <InlineStatus tone="quiet" icon={Check}>
              {l('Sent (simulated). Thank you.', 'أُرسلت (محاكاة). شكرًا لك.')}
            </InlineStatus>
          )}
        </div>
      </div>
    </PageSection>
  );
}

/** Help (S-23): searchable articles, the keyboard shortcuts and a feedback form. */
export function HelpScreen() {
  const l = useL();
  const [keys, setKeys] = useState(false);
  const shortcuts = (
    <Button icon={Keyboard} onClick={() => setKeys(true)}>
      {l('Keyboard shortcuts', 'اختصارات لوحة المفاتيح')}
    </Button>
  );
  return (
    <>
      <PageHeader title={l('Help', 'المساعدة')} actions={shortcuts} />
      <Articles />
      <Feedback />
      <ShortcutsDialog open={keys} onClose={() => setKeys(false)} />
    </>
  );
}
