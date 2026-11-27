/** The few reactions a note can get: warm, not a sticker wall. The emoji itself is stored (`note_reactions.emoji`). */
export const REACTIONS = [
  { key: 'love', emoji: '❤️' },
  { key: 'touched', emoji: '🥹' },
  { key: 'smile', emoji: '😊' },
  { key: 'laugh', emoji: '😂' },
  { key: 'grateful', emoji: '🙏' },
] as const;

export type ReactionKey = (typeof REACTIONS)[number]['key'];
