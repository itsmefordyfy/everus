import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { NoteRow } from '@/db/schema';
import { ensureLocalMedia } from '@/features/couple';
import { imageDataUri } from '@/lib/image-data-uri';

import { mediaKindOf } from '../lib/compose';
import { buildLetterHtml, type PrintableLetter } from '../lib/print-letter';
import { themeOf } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';

/** US Letter in points; A4 printers scale it to fit. */
const PAGE = { width: 612, height: 792 } as const;

/** The page for a note: its words, its theme and its photo (fetched first if the partner's file isn't here yet). */
export async function letterPage(note: NoteRow, words: Pick<PrintableLetter, 'salutation' | 'signature' | 'date'>): Promise<string> {
  const media = mediaKindOf(note.media, note.media_remote_path);
  const photoFile = media === 'photo' ? await ensureLocalMedia('notes', note.id, 'media').catch(() => null) : null;
  return buildLetterHtml({
    ...words,
    body: note.body,
    theme: themeOf(note.theme),
    photo: await imageDataUri(photoFile),
    voiceLabel: media === 'voice' ? NOTES_STRINGS.print.voiceLine : null,
  });
}

/** Opens the system print sheet (AirPrint on iPhone, the print service on Android). Cancelling isn't an error. */
export async function printLetter(html: string): Promise<void> {
  await Print.printAsync({ html, ...PAGE });
}

/** Saves the letter as a PDF and opens the share sheet (save to Files, send, print later). */
export async function shareLetterPdf(html: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html, ...PAGE });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: NOTES_STRINGS.print.shareTitle });
}
