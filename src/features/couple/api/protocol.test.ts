import { describe, expect, test } from '@jest/globals';

import { CoupleError, errorFromServer, parseAcceptedInvite, parseCreatedInvite, parseInvitePreview, parsePulledRows } from './protocol';

describe('errorFromServer', () => {
  test('a database refusal keeps its code and detail', () => {
    const error = errorFromServer({ message: 'bad_record', code: 'P0001', details: 'memories/m1' }, 'everus_push');
    expect(error).toBeInstanceOf(CoupleError);
    expect(error.code).toBe('bad_record');
    expect(error.detail).toBe('memories/m1');
  });

  test('offline is network', () => {
    expect(errorFromServer({ message: 'TypeError: Network request failed', code: '' }, 'everus_pull').code).toBe('network');
    expect(errorFromServer(new TypeError('Failed to fetch'), 'everus_pull').code).toBe('network');
  });

  test('a missing function is not_deployed', () => {
    expect(errorFromServer({ message: 'Could not find the function', code: 'PGRST202' }, 'everus_state').code).toBe('not_deployed');
  });

  test('anything else is unknown, without the message', () => {
    const error = errorFromServer({ message: 'value "secret" is wrong', code: '22P02' }, 'everus_push');
    expect(error.code).toBe('unknown');
    expect(error.detail).toBe('everus_push: 22P02');
  });
});

describe('parsePulledRows', () => {
  test('keeps well-formed rows and tombstones, drops the rest', () => {
    const rows = parsePulledRows([
      { tbl: 'memories', id: 'm1', data: { title: 'Beach' }, updated_at: '2026-11-22T10:00:00+00:00', updated_by: 'a', deleted: false, server_at: '2026-11-22T10:00:01.123456+00:00' },
      { tbl: 'memories', id: 'm2', data: null, updated_at: '2026-11-22T10:00:00+00:00', updated_by: 'a', deleted: true, server_at: '2026-11-22T10:00:02+00:00' },
      { tbl: 'memories', id: 'm3', data: null, updated_at: '2026-11-22T10:00:00+00:00', updated_by: 'a', deleted: false, server_at: '2026-11-22T10:00:02+00:00' },
      { tbl: 'memories', data: {}, updated_at: 'x', server_at: 'y' },
      'junk',
    ]);
    expect(rows.map((row) => row.id)).toEqual(['m1', 'm2']);
    expect(rows[0].server_at).toBe('2026-11-22T10:00:01.123456+00:00');
    expect(rows[1]).toMatchObject({ deleted: true, data: {} });
    expect(parsePulledRows(null)).toEqual([]);
  });
});

describe('linking answers', () => {
  const code = 'cd'.repeat(32);

  test('a created invite', () => {
    expect(parseCreatedInvite({ code, expires_at: '2026-11-22T10:10:00+00:00', kind: 'link' })).toEqual({ code, expiresAt: '2026-11-22T10:10:00+00:00', kind: 'link' });
    expect(() => parseCreatedInvite({ code: 'short', expires_at: '2026-11-22T10:10:00Z', kind: 'link' })).toThrow(CoupleError);
  });

  test('a preview, or null', () => {
    expect(parseInvitePreview({ display_name: 'Alex', kind: 'reconnect', expires_at: '2026-11-22T10:10:00Z' })).toEqual({ displayName: 'Alex', kind: 'reconnect', expiresAt: '2026-11-22T10:10:00Z' });
    expect(parseInvitePreview(null)).toBeNull();
  });

  test('an accepted invite', () => {
    expect(parseAcceptedInvite({ couple_id: 'c1', member_id: 'm1', partner: { member_id: 'p1', display_name: 'Alex' } })).toEqual({ coupleId: 'c1', memberId: 'm1', partner: { memberId: 'p1', name: 'Alex' } });
    expect(() => parseAcceptedInvite({})).toThrow(CoupleError);
  });
});
