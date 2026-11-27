import { EvyDraftHelper } from '@/features/companion';

import type { WrittenKind } from '../lib/compose';

export type EvyNoteWriterProps = {
  kind: WrittenKind;
  partnerName: string | null;
  /** The note's words as they are now, and a way to change them: "Use this one" writes into it. */
  body: string;
  onChangeBody: (text: string) => void;
};

const WHAT: Record<WrittenKind, string> = {
  note: 'a love note for my partner',
  good_morning: 'a good-morning note for my partner',
  good_night: 'a good-night note for my partner',
};

/** "Let Evy write it" in the new-note screen (owner, 2026-11-23): the shared helper, framed as a note that already has its greeting and sign-off. */
export function EvyNoteWriter({ kind, partnerName, body, onChangeBody }: EvyNoteWriterProps) {
  return <EvyDraftHelper what={WHAT[kind]} framing="between" partnerName={partnerName} body={body} onChangeBody={onChangeBody} copy={{ hintPlaceholder: 'I miss you and had a long day' }} />;
}
