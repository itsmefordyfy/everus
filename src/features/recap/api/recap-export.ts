import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { ensureLocalMedia } from '@/features/couple';
import { imageDataUri } from '@/lib/image-data-uri';

import { buildRecapCardHtml, buildRecapPdfHtml, CARD_PAGE, PDF_PAGE } from '../lib/recap-html';
import type { YearRecap } from '../lib/year-recap';
import { RECAP_STRINGS } from '../strings';

export type RecapShareKind = 'card' | 'pdf';
export type RecapProgress = { phase: 'images'; done: number; total: number } | { phase: 'printing' };

/** How many pictures each file carries: the card has room for three, the PDF for the six highlights. */
const PICTURES = { card: 3, pdf: 6 } as const;

/**
 * Makes the recap file and returns its URI: `pdf` is a few Letter pages like the scrapbook; `card` is one 4:5 page (a
 * one-page PDF: the app has no view-capture module, and adding a native one wasn't worth it for a card). Pictures the
 * partner added are fetched first if this phone doesn't have them yet; a picture that can't be had is left out, never the
 * memory.
 */
export async function makeRecapFile(kind: RecapShareKind, recap: YearRecap, names: string | null, formatDay: (day: string) => string, onProgress: (progress: RecapProgress) => void): Promise<string> {
  const wanted = recap.highlights.slice(0, PICTURES[kind]);
  const total = Math.max(1, wanted.length);
  let done = 0;
  onProgress({ phase: 'images', done, total });
  const photos: Record<string, string> = {};
  for (const item of wanted) {
    // A video's picture is its poster frame.
    const column = item.cover.kind === 'video' ? 'thumb_uri' : 'uri';
    const file = await ensureLocalMedia('memory_media', item.cover.mediaId, column).catch(() => null);
    const data = await imageDataUri(file);
    if (data) photos[item.id] = data;
    done += 1;
    onProgress({ phase: 'images', done, total });
  }
  onProgress({ phase: 'printing' });
  const data = { recap, names, photos, formatDay };
  const { uri } = await Print.printToFileAsync(kind === 'card' ? { html: buildRecapCardHtml(data), ...CARD_PAGE } : { html: buildRecapPdfHtml(data), ...PDF_PAGE });
  return uri;
}

/** Opens the share sheet for the made file. Returns false when this phone can't share files. */
export async function shareRecapFile(uri: string, kind: RecapShareKind): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: kind === 'card' ? RECAP_STRINGS.share.cardTitle : RECAP_STRINGS.share.pdfTitle });
  return true;
}
