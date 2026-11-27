import { describe, expect, test } from '@jest/globals';

import { clearSampleArrival, getSamples, isSampleKey, showSampleArrivals, subscribeSamples } from './sample-arrivals';

describe('sample arrivals (Settings → Developer)', () => {
  test('a letter, a pulse and a reaction each make one sample, marked as a sample', () => {
    for (const kind of ['note', 'pulse', 'reaction'] as const) {
      showSampleArrivals(kind);
      expect(getSamples()).toHaveLength(1);
      expect(getSamples()[0].kind).toBe(kind);
      expect(isSampleKey(getSamples()[0].key)).toBe(true);
    }
    expect(isSampleKey('a-real-note-id')).toBe(false);
  });

  test('the queue is three letters, oldest first, each with its own key', () => {
    showSampleArrivals('queue');
    const queue = getSamples();
    expect(queue).toHaveLength(3);
    expect(queue.every((sample) => sample.kind === 'note')).toBe(true);
    expect(new Set(queue.map((sample) => sample.key)).size).toBe(3);
    expect(queue.map((sample) => sample.at)).toEqual([...queue.map((sample) => sample.at)].sort((a, b) => a - b));
  });

  test('closing one takes only that one off and tells the card', () => {
    showSampleArrivals('queue');
    let calls = 0;
    const unsubscribe = subscribeSamples(() => (calls += 1));
    const [first, second, third] = getSamples();
    clearSampleArrival(first.key);
    expect(getSamples().map((sample) => sample.key)).toEqual([second.key, third.key]);
    expect(calls).toBe(1);
    unsubscribe();
    clearSampleArrival(second.key);
    expect(calls).toBe(1);
  });
});
