/** Settings → About → Send feedback (English only; EverUs has no other language). */
export const FEEDBACK_STRINGS = {
  title: 'Send feedback',
  intro: 'Tell us what’s working, what isn’t, or what you’d love to see. Your message opens in your mail app so you can read it and send it yourself.',
  category: 'What is it about?',
  categoryRequired: 'Choose what it’s about.',
  categories: {
    bug: 'Something isn’t working',
    idea: 'An idea or request',
    partner: 'Connecting or syncing with my partner',
    other: 'Something else',
  },
  /** The English names the subject line uses, so the inbox sorts the same whatever the phone says. */
  subjects: {
    bug: 'Bug report',
    idea: 'Feature request',
    partner: 'Connecting or syncing',
    other: 'Feedback',
  },
  details: 'Your message',
  placeholder: 'What happened, or what would you like?',
  detailsRequired: 'Write a few words so we can help.',
  send: 'Open in Mail',
  privacy: (email: string) => `Sent to ${email} from your own mail app. Only the app version and your phone model are added; nothing from your story.`,
} as const;
