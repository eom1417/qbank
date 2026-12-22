import { useEffect, useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { FileDrop } from '../../../design-system/components/xr/core/Fields.js';
import { InlineStatus, ProgressBar } from '../../../design-system/components/xr/core/Feedback.js';
import { CircleX, X } from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL, type L } from '../../l10n.js';

export interface Picked {
  key: string;
  name: string;
  size: number;
  problem: string | null;
  /** Simulated upload progress, 0–1, from the file's real size. */
  sent: number;
  year: number;
}

const MAX_BYTES = 200 * 1024 * 1024;

function problemOf(file: File, l: L): string | null {
  if (!/\.(pdf|png|jpe?g)$/i.test(file.name))
    return l('Only PDF or image files can be imported.', 'يمكن استيراد ملفات PDF أو الصور فقط.');
  if (file.size > MAX_BYTES)
    return l(
      'Larger than 200 MB. Split the book and try again.',
      'أكبر من 200 ميغابايت. قسّم الكتاب وحاول مجددًا.',
    );
  if (/protected|locked/i.test(file.name))
    return l(
      'This PDF is protected; remove the password and try again.',
      'ملف PDF محمي؛ أزل كلمة المرور وحاول مجددًا.',
    );
  return null;
}

/** Edition year suggested from the file name (editable later). */
const yearFrom = (name: string) =>
  Number(/(19|20)\d{2}/.exec(name)?.[0] ?? new Date().getFullYear());

export function pickFiles(files: File[], l: L): Picked[] {
  return files.map((f, i) => ({
    key: `${Date.now()}-${i}-${f.name}`,
    name: f.name,
    size: f.size,
    problem: problemOf(f, l),
    sent: 0,
    year: yearFrom(f.name),
  }));
}

/** Advances simulated uploads; the real app reports bytes sent (XHR progress). */
export function useUploads(
  latency: number,
  setFiles: (update: (p: Picked[]) => Picked[]) => void,
  active: boolean,
) {
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(
      () =>
        setFiles((list) =>
          list.map((f) =>
            f.problem || f.sent >= 1
              ? f
              : { ...f, sent: Math.min(1, f.sent + 250 / (latency * 6)) },
          ),
        ),
      250,
    );
    return () => window.clearInterval(id);
  }, [latency, setFiles, active]);
}

function FileStatus({ file }: { file: Picked }) {
  const l = useL();
  if (file.problem)
    return (
      <InlineStatus tone="danger" icon={CircleX}>
        {file.problem}
      </InlineStatus>
    );
  const mb = (file.size / 1024 / 1024).toFixed(1);
  if (file.sent < 1)
    return (
      <ProgressBar
        value={Math.round(file.sent * 100)}
        max={100}
        label={l(`Uploading ${file.name} (simulated)`, `رفع ${file.name} (محاكاة)`)}
        running={true}
      />
    );
  return (
    <span className="proto-hint x-tnum">
      {l(`Uploaded · ${mb} MB (simulated)`, `رُفع · ${mb} ميغابايت (محاكاة)`)}
    </span>
  );
}

function FileRows({ files, onRemove }: { files: Picked[]; onRemove(key: string): void }) {
  const l = useL();
  const remove = (f: Picked) => (
    <Button
      size="compact"
      variant="quiet"
      icon={X}
      aria-label={l(`Remove ${f.name}`, `أزل ${f.name}`)}
      onClick={() => onRemove(f.key)}
    />
  );
  return (
    <Rows label={l('Chosen files', 'الملفات المختارة')}>
      {files.map((f) => (
        <Row
          key={f.key}
          title={<bdi>{f.name}</bdi>}
          meta={<FileStatus file={f} />}
          aside={remove(f)}
        />
      ))}
    </Rows>
  );
}

/** Step 1: chosen files, validated before upload, each with its own progress. */
export function FilesStep({
  files,
  onAdd,
  onRemove,
}: {
  files: Picked[];
  onAdd(files: File[]): void;
  onRemove(key: string): void;
}) {
  const l = useL();
  const [sample, setSample] = useState(false);
  const addSample = () => {
    setSample(true);
    onAdd([new File(['simulated'], 'Sample question book 2024.pdf', { type: 'application/pdf' })]);
  };
  return (
    <>
      <FileDrop
        title={l('Drop PDF or image files here', 'أفلت ملفات PDF أو الصور هنا')}
        hint={l(
          'Books, lecture notes or exam papers · up to 200 MB each',
          'كتب أو ملاحظات محاضرات أو أوراق اختبارات · حتى 200 ميغابايت لكل ملف',
        )}
        action={l('Choose files', 'اختر الملفات')}
        accept=".pdf,image/*"
        onFiles={onAdd}
      />
      <div className="proto-actions">
        <Button variant="quiet" disabled={sample} onClick={addSample}>
          {l('Try the sample book', 'جرّب الكتاب النموذجي')}
        </Button>
      </div>
      <FileRows files={files} onRemove={onRemove} />
    </>
  );
}
