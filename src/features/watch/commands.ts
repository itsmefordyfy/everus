import type { ResultLedger } from '@/lib/result-ledger';
import { pulseWaitMs } from '@/features/notes/lib/pulse';

import { quickNoteById } from './lib/quick-notes';
import type { WatchCommand, WatchFailure, WatchResult } from './types';

/** What the phone does for the Watch, handed in so the rules below can be tested without a database or a server. */
export type CommandContext = {
  now: () => number;
  /** Connected to the partner: only then does anything reach them. */
  linked: () => boolean;
  partnerId: () => string | null;
  /** The ISO stamp of this phone's last pulse (the Pulse button keeps the same one, so both share the ten-minute rule). */
  lastPulseAt: () => string | null;
  recordPulse: (isoStamp: string) => void;
  ledger: ResultLedger<WatchResult>;
  newId: () => string;
  /** The same writes the app's own Pulse button and note composer make. */
  sendPulse: (toMember: string | null) => Promise<void>;
  sendNote: (row: Record<string, unknown>) => Promise<void>;
  /** The courtesy push to the partner's phone; never awaited for its result, never a reason to fail. */
  notifyPartner: (event: 'pulse' | 'note', url?: string) => void;
  pushSnapshot: () => void;
  /** Whether the couple has Pro. True while the plan is still unknown: never a lock-out because of a slow answer. */
  plus: () => boolean;
};

const refuse = (reason: WatchFailure, data?: Record<string, string | number | null>): WatchResult => ({ ok: false, reason, ...(data ? { data } : {}) });
const OK: WatchResult = { ok: true };

async function run(ctx: CommandContext, command: WatchCommand): Promise<WatchResult> {
  switch (command.type) {
    case 'snapshot.request':
      ctx.pushSnapshot();
      return OK;

    case 'pulse.send': {
      // Sending from the Watch is Pro (the glance is free); the Watch shows a lock, and this refuses an older Watch app too.
      if (!ctx.plus()) return refuse('pro_required');
      if (!ctx.linked()) return refuse('not_linked');
      const now = ctx.now();
      const wait = pulseWaitMs(ctx.lastPulseAt(), new Date(now));
      if (wait > 0) return refuse('wait', { waitSeconds: Math.ceil(wait / 1000) });
      await ctx.sendPulse(ctx.partnerId());
      ctx.recordPulse(new Date(now).toISOString());
      ctx.notifyPartner('pulse', '/notes');
      ctx.pushSnapshot();
      return OK;
    }

    case 'note.send': {
      if (!ctx.plus()) return refuse('pro_required');
      if (!ctx.linked()) return refuse('not_linked');
      const note = quickNoteById(command.noteId);
      if (!note) return refuse('unknown_note');
      const id = ctx.newId();
      await ctx.sendNote({ id, kind: note.kind, body: note.text, media: null, deliver_at: null, to_member: ctx.partnerId() });
      ctx.notifyPartner('note', `/notes/${id}`);
      return OK;
    }
  }
}

/**
 * Runs one command from the Watch. The answer to a command id is remembered, so the Watch's retry of one that already ran (it
 * timed out waiting for the reply) gets the same answer and sends nothing twice. A refusal changes nothing, so it is not
 * remembered; a command that threw is not either (nothing is known to have happened).
 */
export async function handleWatchCommand(ctx: CommandContext, command: WatchCommand): Promise<WatchResult> {
  const known = ctx.ledger.find(command.id);
  if (known) return known;
  // Asking for a snapshot changes nothing, so it isn't remembered.
  if (command.type === 'snapshot.request') return run(ctx, command);
  try {
    const result = await run(ctx, command);
    if (result.ok) {
      try {
        ctx.ledger.remember(command.id, result);
      } catch (error) {
        // The write happened; saying "failed" now would invite a duplicate.
        console.warn('Command ledger could not save', error);
      }
    }
    return result;
  } catch {
    return refuse('failed');
  }
}
