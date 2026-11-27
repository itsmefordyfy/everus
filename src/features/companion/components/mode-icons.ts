import type { IconName } from '@/components/ui/icon';

import type { CompanionMode } from '../lib/protocol';

/** Each mode's glyph, on its chip in the welcome and in the chats list. */
export const MODE_ICONS: Record<CompanionMode, IconName> = {
  draft: 'pencil',
  starters: 'message-circle',
  date_ideas: 'lightbulb',
  gifts: 'gift',
  checkin_summary: 'hand-heart',
  memory_search: 'search',
  recap: 'book-open',
  chat: 'message-circle-heart',
};
