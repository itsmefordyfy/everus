import { useRef, useState } from 'react';

import { composeSupportMail } from '@/features/review';

import { feedbackEmail } from '../lib/feedback-email';
import type { Feedback } from '../types';

/**
 * Opens the phone's mail app with the feedback filled in, addressed to support, the way the rating question's "Write to
 * us" does: the couple reads and sends it themselves, so nothing leaves EverUs unseen and no server is involved. When no
 * mail app can open, the Support page opens instead (`composeSupportMail`). One at a time: a second tap does nothing.
 */
export function useSendFeedback() {
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const send = async (feedback: Feedback): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true;
    setSending(true);
    try {
      const { subject, message, details } = feedbackEmail(feedback);
      return await composeSupportMail(subject, message, details);
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  return { send, sending };
}
