import { useState } from 'react';
import { SupportReportResponse } from '../../../contracts/portability.js';
import { apiRequest } from '../../platform/api/client.js';
import { useAction } from '../../platform/forms/use-submit.js';

/**
 * The support report the owner reads, then copies themselves (FR-22-007): counts and versions,
 * never content. Nothing leaves the device from here.
 */
export function useSupportReport() {
  const [text, setText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const build = useAction(async () => {
    const report = await apiRequest('GET', '/api/support/report', SupportReportResponse);
    setText(JSON.stringify(report, null, 2));
    setCopied(false);
  });
  const copy = () => {
    if (text) void navigator.clipboard.writeText(text).then(() => setCopied(true));
  };
  return { text, copied, build, copy };
}
