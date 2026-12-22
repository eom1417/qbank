import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Combine,
  Search,
  Sparkles,
  Trash2,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { providerName, useDb } from '../../sim/db.js';
import type { Tag } from '../../sim/data-library.js';
import { makesCycle, questionsWithTag, updateTag } from '../../sim/library-actions.js';
import { AiSuggestions } from './AiSuggestions.js';
import { DeleteTagDialog, MergeTagDialog } from './ClassDialogs.js';
import { levelName } from './level-name.js';

function NameAndAliases({ tag }: { tag: Tag }) {
  const l = useL();
  const [name, setName] = useState(tag.name);
  const [alias, setAlias] = useState('');
  const addAlias = () => {
    updateTag(tag.id, { aliases: [...tag.aliases, alias.trim()] });
    setAlias('');
  };
  return (
    <div className="proto-form">
      <TextField label={l('Name', 'الاسم')} value={name} onChange={setName} />
      <Button
        size="compact"
        disabled={!name.trim() || name === tag.name}
        onClick={() => updateTag(tag.id, { name: name.trim() })}
      >
        {l('Rename', 'أعد التسمية')}
      </Button>
      <span className="x-field-label">{l('Aliases', 'أسماء بديلة')}</span>
      <p className="proto-chiplist">
        {tag.aliases.length
          ? tag.aliases.map((a) => <Badge key={a}>{a}</Badge>)
          : l('None', 'لا شيء')}
      </p>
      <TextField label={l('Add an alias', 'أضف اسمًا بديلًا')} value={alias} onChange={setAlias} />
      <Button size="compact" disabled={!alias.trim()} onClick={addAlias}>
        {l('Add alias', 'أضف')}
      </Button>
    </div>
  );
}

function Parents({ tag }: { tag: Tag }) {
  const l = useL();
  const d = useDb();
  const [parent, setParent] = useState('');
  const [refused, setRefused] = useState(false);
  const options = [
    { value: '', label: l('Choose', 'اختر') },
    ...d.tags
      .filter((t) => !tag.parents.includes(t.id))
      .map((t) => ({ value: t.id, label: t.name })),
  ];
  const add = () => {
    if (makesCycle(d.tags, tag.id, parent)) return setRefused(true);
    setRefused(false);
    updateTag(tag.id, { parents: [...tag.parents, parent] });
    setParent('');
  };
  const names = tag.parents.map((p) => d.tags.find((t) => t.id === p)?.name ?? p);
  return (
    <div className="proto-form">
      <span className="x-field-label">{l('Parents', 'الأصول')}</span>
      <p className="proto-chiplist">
        {names.length
          ? names.map((n) => <Badge key={n}>{n}</Badge>)
          : l('Top level', 'المستوى الأعلى')}
      </p>
      <SelectField
        label={l('Add a parent', 'أضف أصلًا')}
        value={parent}
        options={options}
        onChange={setParent}
      />
      <Button size="compact" disabled={!parent} onClick={add}>
        {l('Add parent', 'أضف الأصل')}
      </Button>
      {refused && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {l(
            "A classification can't be its own parent or ancestor.",
            'لا يكون التصنيف أصلًا لنفسه أو لأسلافه.',
          )}
        </Callout>
      )}
    </div>
  );
}

/** One classification: name, aliases, parents, its questions, merge and delete. */
export function TagDetail({ tag, onGone }: { tag: Tag; onGone(): void }) {
  const l = useL();
  const d = useDb();
  const [dialog, setDialog] = useState<'merge' | 'delete' | null>(null);
  const n = questionsWithTag(d, tag.id).length;
  const provider = providerName(d.ai);
  const close = () => {
    setDialog(null);
    if (!d.tags.some((t) => t.id === tag.id)) onGone();
  };
  return (
    <PageSection title={`${levelName(tag, l)} · ${l(`${enQuestions(n)}`, `${arQuestions(n)}`)}`}>
      <NameAndAliases tag={tag} />
      <Parents tag={tag} />
      <div className="proto-actions">
        <Button icon={Search} onClick={() => go(`#/library/questions?tag=${tag.id}`)}>
          {l('Show questions', 'اعرض الأسئلة')}
        </Button>
        <Button icon={Combine} onClick={() => setDialog('merge')}>
          {l('Merge…', 'ادمج…')}
        </Button>
        <Button variant="danger" icon={Trash2} onClick={() => setDialog('delete')}>
          {l('Delete…', 'احذف…')}
        </Button>
      </div>
      {provider && d.ai.capabilities.classify ? (
        <AiSuggestions tag={tag} provider={provider} />
      ) : (
        <Callout icon={Sparkles}>
          {l(
            'AI classification is off. Turn it on in Settings › AI to get suggestions; manual choices are never overwritten.',
            'التصنيف بالذكاء الاصطناعي متوقف. فعّله من الإعدادات › الذكاء الاصطناعي لتلقي اقتراحات؛ لا تُستبدل اختياراتك اليدوية أبدًا.',
          )}
        </Callout>
      )}
      <MergeTagDialog tag={tag} open={dialog === 'merge'} onClose={close} />
      <DeleteTagDialog tag={tag} open={dialog === 'delete'} onClose={close} />
    </PageSection>
  );
}
