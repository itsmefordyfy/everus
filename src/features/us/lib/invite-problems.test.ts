import { describe, expect, test } from '@jest/globals';

import { US_STRINGS } from '../strings';
import { inviteProblemFor } from './invite-problems';

const couple = (code: string) => Object.assign(new Error(code), { name: 'CoupleError', code });

describe('inviteProblemFor', () => {
  test.each([
    ['code_expired', US_STRINGS.problems.expired.title, 'scan_again'],
    ['code_used', US_STRINGS.problems.used.title, 'scan_again'],
    ['invalid_code', US_STRINGS.problems.invalid.title, 'scan_again'],
    ['own_code', US_STRINGS.problems.ownCode.title, 'scan_again'],
    ['already_linked', US_STRINGS.problems.alreadyLinked.title, 'none'],
    ['network', US_STRINGS.problems.offline.title, 'retry'],
    ['not_configured', US_STRINGS.problems.unavailable.title, 'none'],
    ['not_deployed', US_STRINGS.problems.unavailable.title, 'none'],
    ['not_enabled', US_STRINGS.problems.unavailable.title, 'none'],
    ['rate_limited', US_STRINGS.problems.slowDown.title, 'retry'],
    ['too_many_invites', US_STRINGS.problems.slowDown.title, 'retry'],
    ['bad_name', US_STRINGS.problems.noName.title, 'none'],
  ])('%s has its own words', (code, title, action) => {
    expect(inviteProblemFor(couple(code))).toMatchObject({ code, title, action });
  });

  test('a preview that found nothing reads as an unknown code', () => {
    expect(inviteProblemFor('not_found')).toMatchObject({ title: US_STRINGS.problems.invalid.title, action: 'scan_again' });
  });

  test('anything else is a calm generic message with a retry, never the raw error', () => {
    const problem = inviteProblemFor(new Error('duplicate key value violates unique constraint "x"'));
    expect(problem).toMatchObject({ code: 'unknown', title: US_STRINGS.problems.unknown.title, action: 'retry' });
    expect(problem.message).not.toContain('duplicate');
    expect(inviteProblemFor(null).code).toBe('unknown');
  });
});
