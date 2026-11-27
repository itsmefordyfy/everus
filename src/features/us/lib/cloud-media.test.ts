import { describe, expect, test } from '@jest/globals';

import { cloudMediaPath, parseCopied, serializeCopied, transferMedia } from './cloud-media';

describe('cloudMediaPath', () => {
  test('a stored path becomes its place in the Media folder', () => {
    expect(cloudMediaPath('documents://memories/abc.mp4')).toBe('memories/abc.mp4');
    expect(cloudMediaPath('documents://notes/voice-1.m4a')).toBe('notes/voice-1.m4a');
  });
  test('anything that could climb out or is not ours is refused', () => {
    expect(cloudMediaPath('documents://../secret')).toBeNull();
    expect(cloudMediaPath('documents:///etc/passwd')).toBeNull();
    expect(cloudMediaPath('https://example.com/a.jpg')).toBeNull();
    expect(cloudMediaPath('documents://a b/c.jpg')).toBeNull();
  });
});

describe('copied files memory', () => {
  test('round trips and survives junk', () => {
    expect([...parseCopied(serializeCopied(new Set(['a/b.jpg', 'c/d.mp4'])))]).toEqual(['a/b.jpg', 'c/d.mp4']);
    expect(parseCopied('not json').size).toBe(0);
    expect(parseCopied('{"a":1}').size).toBe(0);
    expect(parseCopied(null).size).toBe(0);
  });
});

describe('transferMedia', () => {
  test('does every file, in order, and reports the ones to try again', async () => {
    const seen: string[] = [];
    const result = await transferMedia(['a', 'b', 'c'], async (path) => {
      seen.push(path);
      return path !== 'b';
    }, 1000);
    expect(seen).toEqual(['a', 'b', 'c']);
    expect(result).toEqual({ done: ['a', 'c'], failed: ['b'], notTried: [] });
  });

  test('stops when the time is up and says which files are left for the next run', async () => {
    let clock = 0;
    const result = await transferMedia(['a', 'b', 'c', 'd'], async () => {
      clock += 40;
      return true;
    }, 100, () => clock);
    expect(result.done).toEqual(['a', 'b', 'c']);
    expect(result.notTried).toEqual(['d']);
  });

  test('a thrown error ends the run and is passed on (a full iCloud)', async () => {
    await expect(transferMedia(['a', 'b'], async () => { throw new Error('full'); }, 1000)).rejects.toThrow('full');
  });
});
