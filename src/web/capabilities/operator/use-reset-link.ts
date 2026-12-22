import { useState } from 'react';
import type { ResetLinkResponse, ResetRequestItem } from '../../../contracts/operator.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { resetLink } from './api.js';
import { whatsappUrl } from './view.js';

/** Copies to the clipboard; false where there is none (plain http): the link is shown anyway. */
async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return false;
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
}

/**
 * One reset request's link, passed on by hand (B4). Asking for it goes to the server, which logs
 * each one; then it is copied, or a WhatsApp chat opens with the ready message (name and link).
 */
export function useResetLink(item: ResetRequestItem) {
  const { t } = useI18n();
  const [made, setMade] = useState<ResetLinkResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const chat = (link: string) =>
    whatsappUrl(fill(t('operator.resets.message'), { name: item.displayName, link }));
  const get = useAction(async (then: 'copy' | 'whatsapp') => {
    const link = await resetLink(item.accountId);
    setMade(link);
    if (then === 'whatsapp') window.open(chat(link.link), '_blank', 'noopener');
    else setCopied(await copyText(link.link));
  });
  const copy = () => {
    if (made) void copyText(made.link).then((done) => done && setCopied(true));
  };
  return { made, copied, get, copy, whatsapp: made ? chat(made.link) : null };
}

export type ResetLink = ReturnType<typeof useResetLink>;
