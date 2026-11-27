export type WatchNoteKind = 'note' | 'good_morning' | 'good_night';

/** One ready-made love note the Watch can send. `id` is stable (the Watch sends it back); the phone checks it against `QUICK_NOTES`. */
export type WatchQuickNote = { id: string; kind: WatchNoteKind; label: string; text: string };

/**
 * Everything the Watch shows, pushed by the phone as one small JSON object (`updateApplicationContext`).
 * `v` is the shape's version: the Watch app can lag behind the phone app, so a change that would break an old Watch
 * bumps it and the Watch says "Update EverUs on your Watch". Dates travel as `YYYY-MM-DD` and the Watch counts the days
 * itself, so "days together" is right after midnight even when the phone hasn't pushed since.
 */
export type WatchSnapshot = {
  v: 1;
  /** Epoch ms when the phone built it, so the Watch can say how old what it shows is. */
  sentAt: number;
  /** "Mia & Leo", or just "Mia" before the partner has a name here. */
  names: string;
  partnerName: string | null;
  /** Connected to the partner: only then do a pulse and a note reach them. */
  linked: boolean;
  /** couple_profile.start_date. */
  startDate: string | null;
  /** The next anniversary, milestone or birthday. */
  next: { title: string; date: string; kind: 'anniversary' | 'milestone' | 'birthday' } | null;
  /** The next planned date (`at` is an ISO instant). */
  plan: { id: string; title: string; at: string; place: string | null } | null;
  /**
   * The next time together (Long distance, EverUs Pro): present only when the couple has Plus and "We're apart" is on, so a Free
   * phone's snapshot never carries it. `date` is a calendar day the Watch counts down to itself (right after midnight without the phone);
   * `title` is where (the planner's route, or the note set on Long distance). Additive: an older Watch app ignores it.
   */
  visit: { date: string; title: string | null } | null;
  /** Today's question: who has answered. */
  question: { mine: boolean; partner: boolean };
  /** Epoch ms when another pulse may go (the phone's ten-minute rule); null means now. */
  pulseReadyAt: number | null;
  quickNotes: WatchQuickNote[];
  /**
   * Whether the couple has EverUs Pro: sending a heart or a note from the Watch needs it (the glance is free). Additive: absent from an
   * older phone app, which the Watch reads as allowed (the phone still decides).
   */
  plus: boolean;
};

/** What the Watch asks the phone to do. `id` is made by the Watch and stays the same on a retry, so a repeat never sends twice. */
export type WatchCommand =
  | { id: string; type: 'snapshot.request' }
  | { id: string; type: 'pulse.send' }
  | { id: string; type: 'note.send'; noteId: string };

export type WatchFailure = 'not_linked' | 'wait' | 'unknown_note' | 'pro_required' | 'failed';

/** `wait` carries `data.waitSeconds`. */
export type WatchResult = { ok: true; data?: Record<string, string | number | null> } | { ok: false; reason: WatchFailure; data?: Record<string, string | number | null> };
