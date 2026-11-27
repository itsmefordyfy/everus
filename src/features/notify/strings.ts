import type { PartnerEvent } from './lib/events';

/**
 * Words of partner pushes (English only). Warm and short, and never revealing: no answer, note or memory
 * text ever travels in a push, only that something happened. Read by the server route too.
 */
export const pushStrings: Record<PartnerEvent, { title: (name: string) => string; body: string }> = {
  answered: {
    title: (name) => `${name} answered today’s question`,
    body: 'Your turn. You’ll both see the answers once you’ve replied.',
  },
  note: {
    title: (name) => `${name} left you a note`,
    body: 'Open it when you have a quiet moment.',
  },
  // A heart: always the same words (owner, 2026-11-25): "<Name> is thinking of you."
  pulse: {
    title: (name) => `${name} is thinking of you.`,
    body: 'Open EverUs to send one back.',
  },
  memory: {
    title: (name) => `${name} added a memory`,
    body: 'A new moment in your story.',
  },
  plan: {
    title: (name) => `${name} added a plan`,
    body: 'Take a look when you can.',
  },
  media: {
    title: (name) => `${name} added photos or videos`,
    body: 'New pictures in your story.',
  },
  capsule: {
    title: (name) => `${name} added to a time capsule`,
    body: 'It stays sealed until the day it opens.',
  },
  letter: {
    title: (name) => `${name} wrote you an open-when letter`,
    body: 'Open it when the moment comes.',
  },
  milestone: {
    title: (name) => `${name} added a milestone`,
    body: 'A date worth remembering.',
  },
  money: {
    title: (name) => `${name} added to your money`,
    body: 'A budget, spending or savings you share.',
  },
  reaction: {
    title: (name) => `${name} reacted to your note`,
    body: 'Open it to see how they felt.',
  },
  connect: {
    title: (name) => `${name} shared something with you`,
    body: 'Take a look in Connect.',
  },
  lamp: {
    title: (name) => `${name} is thinking of you.`,
    body: 'Open EverUs to send one back.',
  },
};

/** Used when the sender's name is missing on the server. */
export const PARTNER_FALLBACK_NAME = 'Your partner';
