/**
 * Love notes and Pulse: the public API. Screens live behind the routes `/notes`, `/notes/new?kind=&prompt=` and
 * `/notes/[id]`; Home and Connect may show `useUnreadNotesCount()` / `useLatestPulse()`.
 * The pieces below `// Shared with capsules` are the stationery and voice parts the capsules feature reuses.
 */
export { NotesInbox } from './components/notes-inbox';
export { PartnerArrivals } from './components/partner-arrivals';
export { DismissButton, StageBackdrop, StageInk, StageText } from './components/arrival-stage';
export { stageFor } from './lib/arrival-stage';
export { showSampleArrivals, type SampleKind } from './lib/sample-arrivals';
export { NoteSentHost } from './components/note-sent-dialog';
export { NoteComposer, type NoteComposerProps } from './components/note-composer';
export { NoteReader, type NoteReaderProps } from './components/note-reader';
export { LoveNoteCard, salutation, type LoveNoteCardProps } from './components/love-note-card';
export { useUnreadNotesCount, useLatestPulse, useNotesInbox } from './hooks/use-notes';
export { NOTE_ROUTES } from './lib/routes';
export { PULSE_KEY } from './lib/pulse';
export { sendNote, sendPulse } from './api/notes';
export { sendHeart, type HeartResult } from './api/heart';
export type { Inbox, InboxNote, NoteBox } from './lib/inbox';
export { isMine } from './lib/inbox';

// Shared with capsules (letters, voice notes and photos look and behave the same there).
export { LetterPaper, type LetterPaperProps } from './components/letter-paper';
export { WaxSeal, type WaxSealProps } from './components/wax-seal';
export { VoicePlayer, type VoicePlayerProps } from './components/voice-player';
export { VoiceRecorder, VOICE_MAX_MS, type RecordedVoice, type VoiceRecorderProps } from './components/voice-recorder';
export { PhotoAttachment, type PhotoAttachmentProps } from './components/photo-attachment';
export { headerActionOptions } from './components/header-action';
export { useDiscardGuard, type DiscardGuardText } from './hooks/use-discard-guard';
export { usePartner, nameOf, type PartnerView } from './hooks/use-partner';
export { useNow } from './hooks/use-now';
export { mediaKindOf } from './lib/compose';
export { letterDate, letterDateTime, longDate } from './lib/format';

/**
 * What EverUs Plus adds here (the plan: Free keeps plain text notes and Pulse), for the gating task to wire.
 */
export const NOTES_PLUS_SURFACES = [
  /** A photo with a note: NoteComposer's "Photo" attachment. */
  'notes.photo',
  /** A voice note with a note: NoteComposer's "Voice note" recorder. */
  'notes.voice',
  /** Send later: NoteComposer's "Send later" switch and date (`deliver_at`). */
  'notes.scheduled',
] as const;

export const PLUS_SURFACES = NOTES_PLUS_SURFACES;
