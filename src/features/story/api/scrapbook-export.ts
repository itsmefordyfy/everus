import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { ensureLocalMedia } from '@/features/couple';
import { formatDate } from '@/lib/calendar';
import { imageDataUri as asDataUri } from '@/lib/image-data-uri';

import { buildScrapbookHtml, picturesPerMemory, type ScrapbookLayout, type ScrapbookPage } from '../lib/scrapbook';
import type { MemorySummary } from '../lib/types';
import { STORY_STRINGS } from '../strings';
import { readCoupleProfile, readMediaOf, readPeople } from './story-data';

export type ScrapbookProgress = { phase: 'images'; done: number; total: number } | { phase: 'printing' };

const longDate = (day: string) => formatDate(day, { month: 'long', day: 'numeric', year: 'numeric' });

/**
 * Builds the scrapbook PDF for `memories` (oldest first, as `selectScrapbookMemories` gives them) and returns its file
 * URI. Pictures the partner added are fetched first if this phone doesn't have them yet; a picture that can't be had
 * is left out, never the memory.
 */
export async function makeScrapbookPdf(memories: readonly MemorySummary[], layout: ScrapbookLayout, myMemberId: string, onProgress: (progress: ScrapbookProgress) => void): Promise<string> {
  const media = await readMediaOf(memories.map((memory) => memory.id));
  const perMemory = picturesPerMemory(layout);
  const wanted = memories.map((memory) =>
    media
      .filter((item) => item.memory_id === memory.id)
      .slice(0, perMemory)
      // A video's picture is its poster frame.
      .map((item) => ({ id: item.id, column: item.kind === 'video' ? 'thumb_uri' : 'uri' })),
  );
  const total = wanted.reduce((sum, list) => sum + list.length, 0) + 1;
  let done = 0;
  onProgress({ phase: 'images', done, total });
  const step = () => {
    done += 1;
    onProgress({ phase: 'images', done, total });
  };

  const [profile, people] = await Promise.all([readCoupleProfile(), readPeople()]);
  const coverFile = profile?.cover_photo ? await ensureLocalMedia('couple_profile', profile.id, 'cover_photo').catch(() => null) : null;
  const firstPicture = wanted.find((list) => list.length > 0)?.[0];
  const coverImage = (await asDataUri(coverFile)) ?? (firstPicture ? await asDataUri(await ensureLocalMedia('memory_media', firstPicture.id, firstPicture.column).catch(() => null)) : null);
  step();

  const pages: ScrapbookPage[] = [];
  for (const [index, memory] of memories.entries()) {
    const images: string[] = [];
    for (const picture of wanted[index]) {
      const file = await ensureLocalMedia('memory_media', picture.id, picture.column).catch(() => null);
      const data = await asDataUri(file);
      if (data) images.push(data);
      step();
    }
    pages.push({ title: memory.title, dateLabel: longDate(memory.happenedOn), place: memory.placeName, caption: memory.caption, images });
  }

  const me = people.find((person) => person.id === myMemberId);
  const partner = people.find((person) => person.id !== myMemberId);
  const names = [me?.display_name, partner?.display_name].filter((name): name is string => !!name?.trim()).join(' & ') || null;
  onProgress({ phase: 'printing' });
  const html = buildScrapbookHtml({
    cover: {
      title: profile?.couple_title?.trim() || STORY_STRINGS.scrapbook.coverTitle,
      names,
      since: profile?.start_date ? STORY_STRINGS.scrapbook.since(longDate(profile.start_date)) : null,
      subtitle: STORY_STRINGS.memoryCount(memories.length),
      image: coverImage,
    },
    pages,
    layout,
  });
  // US Letter in points; A4 readers print it scaled.
  const { uri } = await Print.printToFileAsync({ html, width: 612, height: 792 });
  return uri;
}

export async function shareScrapbook(uri: string): Promise<void> {
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: STORY_STRINGS.scrapbook.shareTitle });
}
