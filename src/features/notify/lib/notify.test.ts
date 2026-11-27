import { describe, expect, test } from '@jest/globals';

import { DEFAULT_EVENT_URL, isAppPath, isPartnerEvent, PUSH_THROTTLE_MS, pushWindowMs } from './events';
import { partnerPush, pushName } from './messages';
import { decodePushValue, encodePushValue, isExpoPushToken } from './push-value';
import { mayPush, PushThrottle } from './throttle';

const TOKEN = 'ExponentPushToken[abcdefghijkl0123]';
const ALL_ON = { answers: true, notes: true, pulse: true, memories: true, plans: true };

describe('push value', () => {
  test('a token with every event on is stored as it is', () => {
    expect(encodePushValue(TOKEN, ALL_ON)).toBe(TOKEN);
    expect(decodePushValue(TOKEN)).toEqual({ token: TOKEN, off: new Set() });
  });

  test('switched-off events travel with the token and come back', () => {
    const value = encodePushValue(TOKEN, { ...ALL_ON, pulse: false, plans: false });
    expect(value).toBe(`${TOKEN}|off=pulse,plans`);
    expect(decodePushValue(value)?.off).toEqual(new Set(['pulse', 'plans']));
    expect(value!.length).toBeLessThanOrEqual(256);
  });

  test('every event off stores nothing', () => {
    expect(encodePushValue(TOKEN, { answers: false, notes: false, pulse: false, memories: false, plans: false })).toBeNull();
  });

  test('anything that is not an Expo token is refused both ways', () => {
    expect(isExpoPushToken('ExpoPushToken[xxxxxxx]')).toBe(true);
    expect(isExpoPushToken('https://evil.example')).toBe(false);
    expect(encodePushValue('not-a-token', ALL_ON)).toBeNull();
    expect(decodePushValue('garbage|off=pulse')).toBeNull();
    expect(decodePushValue(null)).toBeNull();
    expect(decodePushValue(`${TOKEN}|off=pulse,unknown`)?.off).toEqual(new Set(['pulse']));
  });
});

describe('throttle', () => {
  test('one push per type per hour', () => {
    expect(mayPush(null, 1000)).toBe(true);
    expect(mayPush(1000, 1000 + PUSH_THROTTLE_MS - 1)).toBe(false);
    expect(mayPush(1000, 1000 + PUSH_THROTTLE_MS)).toBe(true);
    // A clock set back never silences the event.
    expect(mayPush(5000, 1000)).toBe(true);
  });

  test('the server map keys each sender and type apart, and a release frees the key', () => {
    const throttle = new PushThrottle();
    expect(throttle.take('c:a:pulse', 0)).toBe(true);
    expect(throttle.take('c:a:pulse', 10)).toBe(false);
    expect(throttle.take('c:a:note', 10)).toBe(true);
    expect(throttle.take('c:b:pulse', 10)).toBe(true);
    throttle.release('c:a:pulse');
    expect(throttle.take('c:a:pulse', 20)).toBe(true);
  });

  test('a window can be given per take', () => {
    const throttle = new PushThrottle();
    expect(throttle.take('k', 0, 600_000)).toBe(true);
    expect(throttle.take('k', 599_999, 600_000)).toBe(false);
    expect(throttle.take('k', 600_000, 600_000)).toBe(true);
  });

  test('the server map stays bounded', () => {
    const throttle = new PushThrottle(1000, 3);
    for (let i = 0; i < 10; i += 1) expect(throttle.take(`k${i}`, i)).toBe(true);
  });
});

describe('messages', () => {
  test('a push says what happened, never what was written', () => {
    const push = partnerPush('answered', 'Alex');
    expect(push.title).toBe('Alex answered today’s question');
    expect(push.data).toEqual({ url: DEFAULT_EVENT_URL.answered, event: 'answered' });
  });

  test('only links inside the app are kept', () => {
    expect(partnerPush('memory', 'Alex', '/memory/abc').data.url).toBe('/memory/abc');
    expect(partnerPush('memory', 'Alex', 'https://evil.example').data.url).toBe('/story');
    expect(partnerPush('memory', 'Alex', '//evil.example').data.url).toBe('/story');
    expect(partnerPush('memory', 'Alex', '/memory/../../x').data.url).toBe('/story');
    expect(isAppPath('/connect/question?day=2026-11-22')).toBe(true);
  });

  test('names are one short line, with a fallback', () => {
    expect(pushName('  Alex\n\nRivera ')).toBe('Alex Rivera');
    expect(pushName('')).toBe('Your partner');
    expect(pushName('x'.repeat(60))).toHaveLength(40);
  });

  test('a heart always says the same thing: "<Name> is thinking of you."', () => {
    expect(partnerPush('pulse', 'Alex', '/lamp')).toMatchObject({ title: 'Alex is thinking of you.', body: 'Open EverUs to send one back.', data: { url: '/lamp', event: 'pulse' } });
    expect(partnerPush('pulse', 'Alex').title).toBe('Alex is thinking of you.');
    // An older build's heart-lamp event reads the same.
    expect(partnerPush('lamp', 'Alex').title).toBe('Alex is thinking of you.');
    // Other events keep their own words.
    expect(partnerPush('note', 'Alex').body).toBe('Open it when you have a quiet moment.');
  });

  test('a heart waits ten minutes on the server; everything else keeps the short window', () => {
    expect(pushWindowMs('pulse')).toBe(10 * 60 * 1000);
    expect(pushWindowMs('lamp')).toBe(10 * 60 * 1000);
    expect(pushWindowMs('note')).toBe(PUSH_THROTTLE_MS);
  });

  test('events are a closed list', () => {
    expect(isPartnerEvent('pulse')).toBe(true);
    expect(isPartnerEvent('answer_text')).toBe(false);
  });
});
