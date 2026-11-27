import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { myMemberId } from '@/lib/member';

import { cleanName, partnerDisplayName, partnerNameHint, saveCoverPhoto, saveMilestoneDate, saveMyBirthday, saveMyName, savePartnerBirthday, saveRelationshipStatus, saveStoryStart, setPartnerNameHint, statusFrom } from './onboarding-data';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

describe('onboarding writes', () => {
  test('my name becomes my own people row, queued to share; saving again renames it', async () => {
    await saveMyName('  Sam   Rivera ');
    expect(await db.getAllAsync('SELECT id, display_name FROM people')).toEqual([{ id: myMemberId(), display_name: 'Sam Rivera' }]);
    await saveMyName('Sammy');
    expect(await db.getAllAsync('SELECT id, display_name FROM people')).toEqual([{ id: myMemberId(), display_name: 'Sammy' }]);
    expect(await db.getAllAsync("SELECT tbl, id FROM sync_outbox WHERE tbl = 'people'")).toEqual([{ tbl: 'people', id: myMemberId() }]);
  });

  test('an empty name is refused and writes nothing', async () => {
    await expect(saveMyName('   ')).rejects.toThrow();
    expect(await db.getAllAsync('SELECT id FROM people')).toEqual([]);
  });

  test('the start date and cover land on the single couple profile row', async () => {
    await saveStoryStart('2020-02-29');
    await saveCoverPhoto('documents://couple/cover.jpg');
    expect(await db.getAllAsync('SELECT id, start_date, cover_photo FROM couple_profile')).toEqual([{ id: 'profile', start_date: '2020-02-29', cover_photo: 'documents://couple/cover.jpg' }]);
  });

  test('the partner’s name is a hint on this phone, never a people row', async () => {
    setPartnerNameHint(' Alex ');
    expect(partnerNameHint()).toBe('Alex');
    expect(await db.getAllAsync('SELECT id FROM people')).toEqual([]);
    setPartnerNameHint('');
    expect(partnerNameHint()).toBeNull();
  });

  test('a real partner name wins over the hint', () => {
    expect(partnerDisplayName('Alexandra', 'Alex')).toBe('Alexandra');
    expect(partnerDisplayName(null, 'Alex')).toBe('Alex');
    expect(partnerDisplayName('  ', null)).toBeNull();
  });

  test('cleanName trims, collapses spaces and caps the length', () => {
    expect(cleanName('  a  b ')).toBe('a b');
    expect(cleanName('')).toBeNull();
    expect(cleanName('x'.repeat(80))).toHaveLength(60);
  });
});

describe('the dates onboarding asks for', () => {
  const milestones = () => db.getAllAsync('SELECT id, title, date, kind, repeats_yearly, remind_days_before FROM milestones WHERE deleted_at IS NULL ORDER BY id');

  test('my birthday goes on my own people row and clears with null', async () => {
    await saveMyName('Mia');
    await saveMyBirthday('1996-06-03');
    expect(await db.getAllAsync('SELECT id, display_name, birthday FROM people')).toEqual([{ id: myMemberId(), display_name: 'Mia', birthday: '1996-06-03' }]);
    await saveMyBirthday(null);
    expect(await db.getAllAsync('SELECT birthday FROM people')).toEqual([{ birthday: null }]);
  });

  test('the partner’s birthday is a yearly milestone named for them (saving again updates the same one)', async () => {
    await savePartnerBirthday('Leo', '1995-12-09');
    expect(await milestones()).toEqual([{ id: 'onboarding-partner-birthday', title: 'Leo’s birthday', date: '1995-12-09', kind: 'birthday', repeats_yearly: 1, remind_days_before: 7 }]);
    await savePartnerBirthday('Leonardo', '1995-12-10');
    expect(await milestones()).toEqual([{ id: 'onboarding-partner-birthday', title: 'Leonardo’s birthday', date: '1995-12-10', kind: 'birthday', repeats_yearly: 1, remind_days_before: 7 }]);
  });

  test('a partner birthday with no name still reads well, and no date removes it', async () => {
    await savePartnerBirthday(null, '1995-12-09');
    expect((await milestones())[0]).toMatchObject({ title: 'Your partner’s birthday' });
    await savePartnerBirthday(null, null);
    expect(await milestones()).toEqual([]);
  });

  test('engagement and wedding days are yearly milestones; no date removes them', async () => {
    await saveMilestoneDate('engagement', '2026-10-12');
    await saveMilestoneDate('wedding', '2024-05-04');
    expect(await milestones()).toEqual([
      { id: 'onboarding-engagement', title: 'Engaged', date: '2026-10-12', kind: 'engagement', repeats_yearly: 1, remind_days_before: 3 },
      { id: 'onboarding-wedding', title: 'Our wedding day', date: '2024-05-04', kind: 'wedding', repeats_yearly: 1, remind_days_before: 7 },
    ]);
    await saveMilestoneDate('engagement', null);
    expect((await milestones()).map((m) => (m as { id: string }).id)).toEqual(['onboarding-wedding']);
  });

  test('choosing "together" drops both, "engaged" drops only a wedding, "married" keeps what you entered', async () => {
    await saveMilestoneDate('engagement', '2026-10-12');
    await saveMilestoneDate('wedding', '2024-05-04');
    await saveRelationshipStatus('married');
    expect((await milestones()).length).toBe(2);
    await saveRelationshipStatus('engaged');
    expect((await milestones()).map((m) => (m as { id: string }).id)).toEqual(['onboarding-engagement']);
    await saveRelationshipStatus('together');
    expect(await milestones()).toEqual([]);
  });

  test('removing what was never saved is harmless', async () => {
    await saveRelationshipStatus('together');
    await saveMilestoneDate('wedding', null);
    await savePartnerBirthday('Leo', null);
    expect(await milestones()).toEqual([]);
  });

  test('the status is read back from the dates that exist (a wedding means married, an engagement engaged)', () => {
    expect(statusFrom({ wedding: true, engagement: true })).toBe('married');
    expect(statusFrom({ wedding: false, engagement: true })).toBe('engaged');
    expect(statusFrom({ wedding: false, engagement: false })).toBe('together');
  });
});
