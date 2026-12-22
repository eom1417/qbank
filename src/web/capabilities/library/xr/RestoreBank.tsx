import { useState } from 'react';
import type { RestoreResponse } from '../../../../contracts/portability.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { FileDrop } from '../../../design-system/components/xr/core/Fields.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { CircleCheck } from '../../../design-system/components/xr/core/icons.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { restoreBank } from '../../portability/api.js';
import { Problem } from './Problem.js';

/** What came back and what did not (FR-18-006): left-out questions and missing pictures said. */
function Restored({ result }: { result: RestoreResponse }) {
  const { t } = useI18n();
  return (
    <Callout icon={CircleCheck}>
      {fill(t('xr.g5.restore.done'), { questions: result.questions, pictures: result.pictures })}
      {result.skipped > 0 && ` ${fill(t('xr.g5.restore.skipped'), { n: result.skipped })}`}
      {result.missingPictures > 0 &&
        ` ${fill(t('xr.g5.restore.missing'), { n: result.missingPictures })}`}{' '}
      <a href={`/library/${result.bankId}`}>{t('xr.g5.restore.open')}</a>
    </Callout>
  );
}

/**
 * Bringing back an exported bank from its file as a new bank (FR-18-005); nothing the owner has
 * now is changed. The result is said under the page header once the server answered.
 */
export function RestoreBank(props: { open: boolean; onClose(): void; onRestored(): void }) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<RestoreResponse | null>(null);
  const run = useAction(async (chosen: File) => {
    setResult(await restoreBank(chosen));
    setFile(null);
    props.onRestored();
  });
  return (
    <>
      <Problem error={run.error} />
      {result && <Restored result={result} />}
      <ConfirmDialog
        open={props.open}
        title={t('xr.g5.restore.title')}
        confirm={t('xr.g5.restore.confirm')}
        cancel={t('xr.lib.cancel')}
        disabled={file === null || run.busy}
        onConfirm={() => {
          if (file) void run.run(file);
        }}
        onClose={props.onClose}
      >
        <p>{t('xr.g5.restore.what')}</p>
        <FileDrop
          title={file ? file.name : t('xr.g5.restore.file')}
          hint={t('xr.g5.restore.hint')}
          action={t('xr.imp.drop.choose')}
          accept=".zip,application/zip"
          onFiles={(files) => setFile(files[0] ?? null)}
        />
      </ConfirmDialog>
    </>
  );
}
