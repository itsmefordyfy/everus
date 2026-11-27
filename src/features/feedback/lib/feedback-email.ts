import { FEEDBACK_STRINGS } from '../strings';
import type { Feedback } from '../types';

/** The subject is always in English ("EverUs: Feature request"); the message is theirs as written. */
export function feedbackEmail({ category, message }: Feedback): { subject: string; message: string; details: string[] } {
  const name = FEEDBACK_STRINGS.subjects[category];
  return { subject: `EverUs: ${name}`, message: message.trim(), details: [`Category: ${name}`] };
}
