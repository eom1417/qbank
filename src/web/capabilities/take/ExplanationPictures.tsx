import { useState } from 'react';
import { useXrText } from '../../design-system/components/xr/i18n/text.js';
import { Content } from '../../design-system/components/xr/study/Content.js';
import { MediaViewer } from '../../design-system/components/xr/study/MediaViewer.js';
import type { Block, Media } from '../../design-system/components/xr/study/model.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import type { AttemptApi } from './api.js';
import { useOwnPictures } from './use-pictures.js';

/**
 * The explanation's own pictures (M34), shown only where the server revealed the explanation:
 * in a practice's feedback or a result that explains. Each opens in the one media viewer.
 */
export function ExplanationPictures({
  api,
  ids,
}: {
  api: Pick<AttemptApi, 'picture'>;
  ids: readonly string[];
}) {
  const t = useXrText();
  const { locale } = useI18n();
  const url = useOwnPictures(api, ids);
  const [open, setOpen] = useState<number | null>(null);
  const label = (index: number) => t('media.label', { n: index + 1 });
  const items: Media[] = ids.flatMap((id, index) => {
    const src = url(id);
    return src === null ? [] : [{ id, src, alt: label(index), caption: '' }];
  });
  if (items.length === 0) return null;
  const blocks: Block[] = items.map((item) => ({ kind: 'figure', mediaId: item.id }));
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));
  const indexOf = (id: string) => items.findIndex((item) => item.id === id);
  return (
    <>
      <Content
        blocks={blocks}
        field="explanation-pictures"
        lang={locale}
        media={byId}
        figureLabel={(id) => label(indexOf(id))}
        onOpenMedia={(id) => setOpen(indexOf(id))}
      />
      <MediaViewer items={items} index={open} label={label} onIndex={setOpen} />
    </>
  );
}
