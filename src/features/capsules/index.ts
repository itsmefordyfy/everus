/**
 * Open-When letters and time capsules: the public API. Screens live behind `/open-when`, `/open-when/new`,
 * `/open-when/[id]`, `/capsules`, `/capsules/new`, `/capsules/[id]` and `/capsules/add?capsule=`. Mount
 * `<NotesReminders />` once (root layout) for the capsule-opening reminders.
 */
export { OpenWhenList } from './components/open-when-list';
export { OpenWhenComposer } from './components/open-when-composer';
export { OpenWhenLetter, type OpenWhenLetterProps } from './components/open-when-letter';
export { CapsuleList } from './components/capsule-list';
export { CapsuleComposer } from './components/capsule-composer';
export { CapsuleView, type CapsuleViewProps } from './components/capsule-view';
export { CapsuleAddItems, type CapsuleAddItemsProps } from './components/capsule-add-items';
export { NotesReminders } from './components/notes-reminders';
export { Envelope, type EnvelopeProps } from './components/envelope';
export { useOpenWhenLetters, useTimeCapsules } from './hooks/use-capsules';
export { capsuleLock, openWhenState, type CapsuleLock } from './lib/capsule-state';

/** What EverUs Plus adds here (the plan), for the gating task to wire. Nothing is deleted when Plus ends. */
export const CAPSULES_PLUS_SURFACES = [
  /** Writing an Open-When letter (`/open-when/new`); reading and opening ones already written stays open to both. */
  'open_when.write',
  /** Creating a time capsule (`/capsules/new`) and adding to one (`/capsules/add`); opening one on its day stays open. */
  'capsules.create',
] as const;

export const PLUS_SURFACES = CAPSULES_PLUS_SURFACES;
