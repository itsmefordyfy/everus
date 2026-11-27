/**
 * The in-app rating question (the playbook's docs/RATING.md; rules in `lib/rating-engine`, copied verbatim). Mount
 * `<ReviewTracker />` and `<RatingPromptHost />` once at the root; call `noteMilestone(name, key)` from the handler of
 * something the couple just finished and saved. State is `review:v1` on this phone only.
 */
export { RatingPromptHost } from './components/rating-prompt-host';
export { ReviewTracker } from './components/review-tracker';
export { noteMilestone, type RatingMilestone } from './lib/rating-triggers';
export { initialReviewState, type ReviewState } from './review-slice';
export { openStoreReview, storeReviewUrl } from './lib/store-listing';
export { composeSupportMail } from './lib/feedback-mail';
