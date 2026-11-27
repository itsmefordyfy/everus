/** What a piece of feedback is about, in the order the form lists them. */
export const FEEDBACK_CATEGORIES = ['bug', 'idea', 'partner', 'other'] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export type Feedback = {
  category: FeedbackCategory;
  message: string;
};
