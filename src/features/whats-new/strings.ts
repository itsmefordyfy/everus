/** The release notes sheet (English only). One entry per note id, keyed in `release-notes.ts`. */
export const WHATS_NEW_STRINGS = {
  title: 'What’s new',
  headline: 'What’s new in EverUs',
  version: (version: string) => `Version ${version}`,
  gotIt: 'Got it',
  empty: 'This version has no release notes.',
  items: {
    torchNoCamera: { title: 'A torch that never opens the camera', body: 'When your partner holds the heart lamp, your phone’s torch lights up on its own. EverUs doesn’t start the camera or ask for it.' },
    lampLetsGo: { title: 'The lamp lets go when you do', body: 'Close the heart lamp and your partner’s glow ends right away, instead of lingering a few seconds.' },
    tidierSettings: { title: 'A tidier Settings', body: 'Appearance has its own page, and About now holds help, feedback, rating, what’s new and our other apps.' },
    feedbackAndRating: { title: 'Tell us what you think', body: 'Send feedback or rate EverUs from Settings → About, and follow us on Facebook.' },
  },
} as const;
