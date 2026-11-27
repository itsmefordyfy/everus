import { describe, expect, test } from '@jest/globals';

import { defaultDeliverAt, mediaKindOf, noteRowFrom, storedKind, validateNote, type NoteDraft } from './compose';

const NOW = new Date('2026-11-22T12:00:00.000Z');
const draft = (extra: Partial<NoteDraft> = {}): NoteDraft => ({
  kind: 'note',
  body: 'Thank you for today',
  photo: null,
  voice: null,
  scheduled: false,
  deliverAt: '2026-11-23T08:00:00.000Z',
  ...extra,
});

describe('validateNote', () => {
  test('a note needs words, a photo or a voice note', () => {
    expect(validateNote(draft({ body: '   ' }), NOW)).toEqual({ body: 'empty' });
    expect(validateNote(draft({ body: '', photo: 'file:///p.jpg' }), NOW)).toEqual({});
    expect(validateNote(draft({ body: '', voice: { uri: 'file:///v.m4a', durationMs: 3000 } }), NOW)).toEqual({});
  });

  test('a scheduled time must be ahead', () => {
    expect(validateNote(draft({ scheduled: true, deliverAt: '2026-11-22T11:00:00.000Z' }), NOW)).toEqual({ deliverAt: 'past' });
    expect(validateNote(draft({ scheduled: true }), NOW)).toEqual({});
    // Not scheduled: the time field is ignored.
    expect(validateNote(draft({ scheduled: false, deliverAt: 'x' }), NOW)).toEqual({});
  });

  test('a very long note is refused', () => {
    expect(validateNote(draft({ body: 'a'.repeat(4001) }), NOW)).toEqual({ body: 'too_long' });
  });
});

test('storedKind: plain notes say photo or voice; good morning keeps its kind', () => {
  expect(storedKind(draft())).toBe('note');
  expect(storedKind(draft({ photo: 'p' }))).toBe('photo');
  expect(storedKind(draft({ voice: { uri: 'v', durationMs: 1 } }))).toBe('voice');
  expect(storedKind(draft({ kind: 'good_morning', photo: 'p' }))).toBe('good_morning');
});

test('noteRowFrom trims the body and sets deliver_at only when scheduled', () => {
  expect(noteRowFrom(draft({ body: '  Hi  ' }), { id: 'n1', media: null, toMember: 'you' })).toEqual({
    id: 'n1',
    kind: 'note',
    body: 'Hi',
    media: null,
    deliver_at: null,
    to_member: 'you',
  });
  expect(noteRowFrom(draft({ scheduled: true }), { id: 'n1', media: 'documents://notes/a.m4a', toMember: 'you' }).deliver_at).toBe('2026-11-23T08:00:00.000Z');
});

test('a themed letter stores its theme; plain paper stores nothing', () => {
  expect(noteRowFrom(draft({ theme: 'hearts' }), { id: 'n1', media: null, toMember: 'you' }).theme).toBe('hearts');
  expect('theme' in noteRowFrom(draft({ theme: 'plain' }), { id: 'n1', media: null, toMember: 'you' })).toBe(false);
});

test('mediaKindOf reads the local file or the couple copy', () => {
  expect(mediaKindOf('documents://notes/a.m4a', null)).toBe('voice');
  expect(mediaKindOf(null, 'c1/notes/n1-media.jpg#3')).toBe('photo');
  expect(mediaKindOf(null, 'c1/notes/n1-media.m4a#1')).toBe('voice');
  expect(mediaKindOf(null, null)).toBeNull();
});

test('defaultDeliverAt is tomorrow at 8:00 local', () => {
  const at = new Date(defaultDeliverAt(new Date(2026, 10, 22, 21, 30)));
  expect([at.getDate(), at.getHours(), at.getMinutes()]).toEqual([23, 8, 0]);
});

test('a photo background is saved with the note and takes the place of a theme', () => {
  const row = noteRowFrom(draft({ theme: 'hearts' }), { id: 'n1', media: null, toMember: 'you', background: 'documents://notes/bg.jpg' });
  expect(row.bg_media).toBe('documents://notes/bg.jpg');
  expect(row).not.toHaveProperty('theme');
  const themed = noteRowFrom(draft({ theme: 'hearts' }), { id: 'n2', media: null, toMember: 'you' });
  expect(themed.theme).toBe('hearts');
  expect(themed).not.toHaveProperty('bg_media');
});

test('a Pro envelope style is saved with the note only while Pro allows it; a default look stores nothing', () => {
  const styled = draft({ envelope: { seal: 'gold', monogram: 'A', paper: 'blush' } });
  const withPro = noteRowFrom(styled, { id: 'n1', media: null, toMember: 'you', envelopeAllowed: true });
  expect(withPro.envelope).toBe('{"v":1,"seal":"gold","mono":"A","paper":"blush"}');
  // Free, a lapsed plan, or no answer about the plan: the default envelope, and the row has no such column at all.
  expect(noteRowFrom(styled, { id: 'n2', media: null, toMember: 'you', envelopeAllowed: false })).not.toHaveProperty('envelope');
  expect(noteRowFrom(styled, { id: 'n3', media: null, toMember: 'you' })).not.toHaveProperty('envelope');
  expect(noteRowFrom(draft({ envelope: { seal: 'rose', monogram: null, paper: 'classic' } }), { id: 'n4', media: null, toMember: 'you', envelopeAllowed: true })).not.toHaveProperty('envelope');
  expect(noteRowFrom(draft(), { id: 'n5', media: null, toMember: 'you', envelopeAllowed: true })).not.toHaveProperty('envelope');
});
