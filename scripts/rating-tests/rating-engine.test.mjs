// Copied into each app as scripts/rating-tests/rating-engine.test.mjs (the engine's path is the only thing to adjust).
import assert from 'node:assert/strict';
import { test } from 'node:test';

const SRC = new URL('../../src', import.meta.url).pathname;
const E = await import(`${SRC}/features/review/lib/rating-engine.ts`);
const { DEFAULT_RATING_CONFIG: C } = E;

const MIN = 60 * 1000;
const ctx = (today, extra = {}) => ({ today, version: '1.0.0', demo: false, ...extra });

/** An install used for a few days, with `n` accomplishments (the first `strong` of them strong). */
function used({ n = 2, strong = 0, sessions = 3, days = ['2026-01-01', '2026-01-03'] } = {}) {
  let s = E.initialRatingState;
  let now = 0;
  for (let i = 0; i < sessions; i += 1) {
    s = E.recordForeground(s, days[Math.min(i, days.length - 1)], (now += 2 * C.sessionGapMs));
  }
  for (let i = 0; i < n; i += 1) s = E.recordAccomplishment(s, { name: 'a', strong: i < strong, key: `k${i}` }).state;
  return s;
}
const reason = (state, today = '2026-01-10', extra) => {
  const d = E.evaluateRating(state, ctx(today, extra));
  return d.ok ? 'ok' : d.reason;
};

test('daysBetween counts whole calendar days, across months and leap years', () => {
  assert.equal(E.daysBetween('2026-01-01', '2026-01-31'), 30);
  assert.equal(E.daysBetween('2026-01-31', '2026-03-01'), 29);
  assert.equal(E.daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.equal(E.daysBetween('2026-01-05', '2026-01-01'), -4);
});

test('a fresh install never asks, and never in the first session', () => {
  assert.equal(reason(E.initialRatingState), 'first_session');
  const first = E.recordForeground(E.initialRatingState, '2026-01-01', 1);
  let s = first;
  for (let i = 0; i < 5; i += 1) s = E.recordAccomplishment(s, { name: 'a', strong: true }).state;
  assert.equal(reason(s, '2026-01-09'), 'first_session');
});

test('a quick background and foreground is the same session; a long absence is a new one', () => {
  let s = E.recordForeground(E.initialRatingState, '2026-01-01', 0);
  s = E.recordForeground(s, '2026-01-01', 5 * MIN);
  assert.equal(s.sessions, 1);
  s = E.recordForeground(s, '2026-01-01', 5 * MIN + C.sessionGapMs);
  assert.equal(s.sessions, 2);
  assert.equal(s.activeDays, 1);
  s = E.recordForeground(s, '2026-01-02', 5 * MIN + C.sessionGapMs + 1);
  assert.equal(s.activeDays, 2);
  // A clock that went backwards starts a new session instead of freezing the count.
  assert.equal(E.recordForeground(s, '2026-01-02', 0).sessions, s.sessions + 1);
});

test('needs the days of use too, not only sessions', () => {
  const sameDay = used({ days: ['2026-01-01'] });
  assert.equal(reason(sameDay, '2026-01-01'), 'too_new');
  assert.equal(reason(used(), '2026-01-02'), 'too_new');
});

test('needs two accomplishments, or one strong milestone', () => {
  assert.equal(reason(used({ n: 0 })), 'not_enough_value');
  assert.equal(reason(used({ n: 1 })), 'not_enough_value');
  assert.equal(reason(used({ n: 2 })), 'ok');
  assert.equal(reason(used({ n: 1, strong: 1 })), 'ok');
});

test('the same record is counted once, however many times the handler runs', () => {
  let s = E.initialRatingState;
  const first = E.recordAccomplishment(s, { name: 'service_logged', key: 'svc-1' });
  assert.equal(first.counted, true);
  const again = E.recordAccomplishment(first.state, { name: 'service_logged', key: 'svc-1' });
  assert.equal(again.counted, false);
  assert.equal(again.state.accomplishments, 1);
  // The same id under another milestone is a different accomplishment; no key is always counted.
  assert.equal(E.recordAccomplishment(again.state, { name: 'receipt_saved', key: 'svc-1' }).counted, true);
  assert.equal(E.recordAccomplishment(again.state, { name: 'service_logged' }).counted, true);
  assert.equal(E.recordAccomplishment(E.recordAccomplishment(s, { name: 'x' }).state, { name: 'x' }).state.milestones.x, 2);
});

test('the remembered keys and names stay bounded', () => {
  let s = E.initialRatingState;
  for (let i = 0; i < 200; i += 1) s = E.recordAccomplishment(s, { name: `m${i}`, key: `k${i}` }).state;
  assert.ok(s.seenKeys.length <= 60);
  assert.ok(Object.keys(s.milestones).length <= 60);
  assert.equal(s.accomplishments, 200);
});

test('demo data never asks', () => {
  assert.equal(reason(used(), '2026-01-10', { demo: true }), 'demo');
});

test('repeated errors hold the ask back until the week passes', () => {
  let s = used();
  for (let i = 0; i < 3; i += 1) s = E.recordError(s, '2026-01-09');
  assert.equal(reason(s, '2026-01-10'), 'recent_errors');
  assert.equal(reason(s, '2026-01-15'), 'recent_errors');
  assert.equal(reason(s, '2026-01-16'), 'ok');
  // Two errors are not "repeated".
  assert.equal(reason(E.recordError(E.recordError(used(), '2026-01-09'), '2026-01-09')), 'ok');
});

test('"Not now" waits at least 30 days, a closed prompt 60, feedback 90', () => {
  const asked = (outcome) => E.recordOutcome(E.recordPromptShown(used(), '2026-01-10'), outcome, '2026-01-10', '1.0.0');
  assert.equal(reason(asked('later'), '2026-01-10'), 'cooldown');
  assert.equal(reason(asked('later'), '2026-02-08'), 'cooldown');
  assert.equal(reason(asked('later'), '2026-02-09'), 'ok');
  assert.equal(reason(asked('dismissed'), '2026-03-10'), 'cooldown');
  assert.equal(reason(asked('dismissed'), '2026-03-12'), 'ok');
  assert.equal(reason(asked('neutral'), '2026-04-08'), 'cooldown');
  assert.equal(reason(asked('negative'), '2026-04-10'), 'ok');
});

test('even a shown prompt with no answer yet holds the 30-day gap', () => {
  const s = E.recordPromptShown(used(), '2026-01-10');
  assert.equal(reason(s, '2026-01-20'), 'cooldown');
  assert.equal(reason(s, '2026-02-09'), 'ok');
});

test('after "Yes" the app asks again only a year later and only in a new version', () => {
  const yes = E.recordOutcome(E.recordPromptShown(used(), '2026-01-10'), 'positive', '2026-01-10', '1.0.0');
  assert.equal(yes.positiveVersion, '1.0.0');
  assert.equal(reason(yes, '2026-06-01'), 'already_positive');
  assert.equal(reason(yes, '2027-01-10', {}), 'same_version');
  assert.equal(E.evaluateRating(yes, ctx('2027-01-10', { version: '1.4.0' })).ok, true);
  const never = E.resolveRatingConfig({ afterPositiveDays: null });
  assert.equal(E.evaluateRating(yes, ctx('2030-01-10', { version: '9.0.0' }), never).ok, false);
});

test('the engine never says a review was submitted: the only record is the answer and the day', () => {
  const yes = E.recordOutcome(used(), 'positive', '2026-01-10', '1.0.0');
  assert.equal('reviewed' in yes || 'ratedOn' in yes || 'submitted' in yes, false);
  assert.equal(yes.lastOutcome, 'positive');
});

test('cooldownDays follows the config and never goes under the general gap', () => {
  assert.equal(E.cooldownDays('later'), 30);
  assert.equal(E.cooldownDays('dismissed'), 60);
  assert.equal(E.cooldownDays('neutral'), 90);
  assert.equal(E.cooldownDays('positive'), 365);
  assert.equal(E.cooldownDays('later', E.resolveRatingConfig({ afterNotNowDays: 3 })), 30);
  assert.equal(E.cooldownDays('positive', E.resolveRatingConfig({ afterPositiveDays: null })), null);
});

test('overrides are checked: bad values are ignored, good ones apply', () => {
  const c = E.resolveRatingConfig({ minAccomplishments: 5, minSessions: -1, afterDismissDays: 'soon', maxRecentErrors: NaN, requireNewVersionAfterPositive: false });
  assert.equal(c.minAccomplishments, 5);
  assert.equal(c.minSessions, C.minSessions);
  assert.equal(c.afterDismissDays, C.afterDismissDays);
  assert.equal(c.maxRecentErrors, C.maxRecentErrors);
  assert.equal(c.requireNewVersionAfterPositive, false);
  assert.deepEqual(E.resolveRatingConfig(), C);
});

test('a stricter config is honoured by the decision', () => {
  const strict = E.resolveRatingConfig({ minAccomplishments: 5 });
  assert.equal(E.evaluateRating(used({ n: 3 }), ctx('2026-01-10'), strict).ok, false);
  assert.equal(E.evaluateRating(used({ n: 5 }), ctx('2026-01-10'), strict).ok, true);
});

test('hydrate: malformed or missing data starts over, good data survives a round trip', () => {
  for (const bad of [undefined, null, 5, 'x', [], { firstSeenOn: 'yesterday', activeDays: -3, errorDays: 'no', milestones: { a: -1 } }]) {
    const s = E.hydrateRatingState(bad);
    assert.equal(s.firstSeenOn, null);
    assert.equal(s.activeDays, 0);
    assert.equal(s.sessions, 0);
    assert.deepEqual(s.errorDays, []);
    assert.deepEqual(s.milestones, {});
  }
  const s = E.recordOutcome(E.recordPromptShown(used({ n: 3, strong: 1 }), '2026-01-10'), 'dismissed', '2026-01-10', '1.0.0');
  assert.deepEqual(E.hydrateRatingState(JSON.parse(JSON.stringify(s))), s);
});

test('hydrate: the first version of the store ask carries over without asking the same person again', () => {
  const old = { firstSeenOn: '2026-01-01', lastActiveOn: '2026-02-01', activeDays: 9, goodMoments: 6, askedOn: '2026-02-01', askedVersion: '1.6.0' };
  const s = E.hydrateRatingState(old);
  assert.equal(s.accomplishments, 6);
  assert.equal(s.sessions, 9);
  assert.equal(s.positiveOn, '2026-02-01');
  assert.equal(s.positiveVersion, '1.6.0');
  assert.equal(s.lastOutcome, 'positive');
  assert.equal(E.evaluateRating(s, ctx('2026-04-01', { version: '1.9.0' })).ok, false);
  // A person who had never been asked is past their first session, and ready once the rules allow.
  const unasked = E.hydrateRatingState({ ...old, askedOn: null, askedVersion: null });
  assert.equal(E.evaluateRating(unasked, ctx('2026-04-01')).ok, true);
});

test('an unresolved prompt that was only shown survives a restart as a cooldown', () => {
  const shown = E.recordPromptShown(used(), '2026-01-10');
  const reloaded = E.hydrateRatingState(JSON.parse(JSON.stringify(shown)));
  assert.equal(reason(reloaded, '2026-01-12'), 'cooldown');
});
