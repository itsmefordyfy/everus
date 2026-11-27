/** Everything the rating question says (English only; EverUs has no other language). Warm, never salesy. */
export const RATING_COPY = {
  title: 'Enjoying EverUs?',
  body: 'Enjoying your journey with EverUs? We’d love to hear your feedback. Your review helps us keep creating meaningful experiences for couples.',
  love: 'Yes, I love it!',
  okay: 'It’s okay',
  notReally: 'Not really',
  later: 'Not now',
  feedbackTitleOkay: 'Thanks for telling us. What could be better?',
  feedbackTitleNot: 'Sorry to hear that. What could be better?',
  feedbackHint: 'Optional. This stays between us: it is never posted as a review.',
  write: 'Write to us',
  skip: 'No thanks',
  close: 'Close',
  /** The start of the email the couple sees in their own mail app and sends (or not) themselves. */
  mailSubject: 'EverUs: Feedback',
  mailBody: 'Tell us what could be better:',
} as const;

/** Fixed reasons, so what is learned never needs anything the couple typed. */
export const FEEDBACK_REASONS = [
  { value: 'bugs', label: 'Something doesn’t work' },
  { value: 'missing', label: 'A feature I need is missing' },
  { value: 'confusing', label: 'It’s hard to figure out' },
  { value: 'syncing', label: 'Syncing with my partner' },
  { value: 'other', label: 'Something else' },
] as const;

export type FeedbackReason = (typeof FEEDBACK_REASONS)[number]['value'];
