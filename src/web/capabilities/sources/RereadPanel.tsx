import { useState } from 'react';
import { Alert, Button, MutedText, Stack, TextField } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { rereadSource } from './api.js';
import { useJobStart } from './use-job-start.js';

interface RereadPanelProps {
  sourceId: string;
  hasOriginal: boolean;
}

/**
 * "Read the book again" (M50): reads the book's PDF again with the free reading, no AI. Apart
 * from "Check again with AI", which reads no file. Without the original, the same PDF is chosen
 * again; the server takes no other file.
 */
export function RereadPanel({ sourceId, hasOriginal }: RereadPanelProps) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const { open, setOpen, start } = useJobStart(() =>
    rereadSource(sourceId, hasOriginal ? null : file),
  );
  if (!open)
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t('source.reread')}
      </Button>
    );
  return (
    <Stack>
      <MutedText>{t('source.reread.lead')}</MutedText>
      {!hasOriginal && (
        <TextField
          type="file"
          label={t('source.reread.file')}
          hint={t('source.reread.needFile')}
          accept="application/pdf"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      )}
      <Button disabled={!hasOriginal && !file} busy={start.busy} onClick={() => void start.run()}>
        {t('source.reread.start')}
      </Button>
      {start.error && <Alert tone="error">{t(start.error)}</Alert>}
    </Stack>
  );
}
