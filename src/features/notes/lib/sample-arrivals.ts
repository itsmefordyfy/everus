import type { Arrival, SampleLetter } from './arrivals';

/**
 * Sample "arrived" cards for testing, fired from Settings → Developer (development builds only, never a store build): a love
 * letter, a pulse, a reaction, or three letters at once to see the queue. They are shown by the same card the real ones use
 * (`PartnerArrivals`), ahead of any real arrival, and touch no data: closing one just removes it. Pure store, no React.
 */

export type SampleKind = 'note' | 'pulse' | 'reaction' | 'queue';

let samples: readonly Arrival[] = [];
let counter = 0;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) listener();
};

export const isSampleKey = (key: string) => key.startsWith('sample:');
export const subscribeSamples = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const getSamples = () => samples;

/** Three different letters, so the queue also shows how the effect follows the stationery and the kind of note. */
const LETTERS: readonly SampleLetter[] = [
  { noteKind: 'note', theme: 'valentines', envelope: '{"v":1,"seal":"ruby","mono":"AL","paper":"blush"}', body: 'My love,\n\nI woke up thinking about you again. Nothing happened today that I didn’t want to tell you first. Thank you for being the person I turn to.\n\nSee you soon.' },
  { noteKind: 'good_night', theme: 'starry', envelope: '{"v":1,"seal":"gold","paper":"midnight"}', body: 'Sleep well, my love. Today was better because you were in it. I’ll be right here in the morning, and every morning after.' },
  { noteKind: 'note', theme: 'christmas', body: 'Merry Christmas, my favourite person. Wherever we are this year, you are home to me. I can’t wait to unwrap the next one with you.' },
];

function make(kind: Exclude<SampleKind, 'queue'>, at: number): Arrival {
  counter += 1;
  const key = `sample:${counter}`;
  if (kind === 'reaction') return { key, kind, noteId: key, emoji: '❤️', at };
  if (kind === 'note') return { key, kind, noteId: key, at, sample: LETTERS[counter % LETTERS.length] };
  return { key, kind, noteId: key, at };
}

/** Queues sample arrivals (replacing any still showing), oldest first like the real queue. */
export function showSampleArrivals(kind: SampleKind): void {
  const now = Date.now();
  samples = kind === 'queue' ? [make('note', now - 2000), make('note', now - 1000), make('note', now)] : [make(kind, now)];
  emit();
}

/** Takes one off once it is closed or opened. */
export function clearSampleArrival(key: string): void {
  samples = samples.filter((sample) => sample.key !== key);
  emit();
}
