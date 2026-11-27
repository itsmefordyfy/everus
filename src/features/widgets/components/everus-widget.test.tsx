import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';

import { buildWidgetProps, type EverUsWidgetProps, type WidgetSource, type WidgetView } from '../lib/widget-data';

/**
 * The build turns a function marked 'widget' into a source string (in Jest too), so these tests run a copy of
 * each layout without the directive: the same code as a plain function whose returned tree can be read
 * (Bubblie's approach). It checks every widget, size and state draws without throwing, and what each shows.
 */

type Layout = (props: EverUsWidgetProps | undefined, environment: unknown) => unknown;
const layouts: Record<'ios' | 'android', Layout> = {} as Record<'ios' | 'android', Layout>;
const copies: string[] = [];

beforeAll(() => {
  for (const platform of ['ios', 'android'] as const) {
    const copy = path.join(__dirname, `layout-under-test-${platform}.tmp.tsx`);
    fs.writeFileSync(copy, fs.readFileSync(path.join(__dirname, `everus-widget.${platform}.tsx`), 'utf8').replace("  'widget';\n", ''));
    copies.push(copy);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    layouts[platform] = (require(`./layout-under-test-${platform}.tmp`) as { EverUsWidgetLayout: Layout }).EverUsWidgetLayout;
  }
});
afterAll(() => {
  for (const copy of copies) fs.rmSync(copy, { force: true });
});

const SOURCE: WidgetSource = {
  startDate: '2021-02-14',
  myName: 'Sam',
  partnerName: 'Alex',
  coupleTitle: null,
  photo: 'file:///widgets/cover-1.jpg',
  questions: { '2026-11-22': 'What made you smile today?' },
  plans: [{ title: 'Dinner at Lila’s', day: '2026-11-26' }],
  unreadNotes: 2,
  heart: { id: 'h1', at: new Date(2026, 10, 22, 0, 0, 0).getTime() },
  heartFelt: null,
  visits: { free: null, freeNote: null, plans: [{ id: 'v1', starts_on: '2026-12-05', ends_on: null, booked: 1, route: 'Manila to Naga' }] },
};
const props = (view: WidgetView, source: Partial<WidgetSource> = {}, plus = true): EverUsWidgetProps => ({
  ...buildWidgetProps({ ...SOURCE, ...source }, '2026-11-22', { accent: 'rose', plus }),
  view,
});
const env = (widgetFamily: string, colorScheme: 'light' | 'dark' = 'light') => ({ colorScheme, widgetFamily, configuration: undefined });
const draw = (platform: 'ios' | 'android', p: EverUsWidgetProps | undefined, family = 'systemSmall', scheme: 'light' | 'dark' = 'light') => JSON.stringify(layouts[platform](p, env(family, scheme)));

const FAMILIES = ['systemSmall', 'systemMedium', 'systemLarge', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline'];
const VIEWS: WidgetView[] = ['days', 'anniversary', 'photo', 'question', 'lamp', 'plan', 'notes', 'actions', 'visit'];

describe('widget layouts', () => {
  test('every widget, size and scheme draws, with data, without a start date, and with no props at all (the gallery)', () => {
    for (const platform of ['ios', 'android'] as const) {
      for (const view of VIEWS) {
        for (const family of FAMILIES) {
          for (const scheme of ['light', 'dark'] as const) {
            expect(() => draw(platform, props(view), family, scheme)).not.toThrow();
            expect(() => draw(platform, props(view, { startDate: null, photo: null }), family, scheme)).not.toThrow();
            expect(() => draw(platform, { view } as EverUsWidgetProps, family, scheme)).not.toThrow();
          }
        }
      }
      expect(() => draw(platform, undefined)).not.toThrow();
    }
  });

  test('Days together shows the count and the names', () => {
    expect(draw('ios', props('days'), 'systemMedium')).toContain('2,107');
    expect(draw('ios', props('days'), 'systemMedium')).toContain('Sam & Alex');
    expect(draw('ios', props('days'), 'accessoryInline')).toContain('2,107 days together');
    expect(draw('android', props('days'))).toContain('2,107');
  });

  test('Next anniversary counts down', () => {
    const drawn = draw('ios', props('anniversary'), 'systemSmall');
    expect(drawn).toContain('84');
    expect(drawn).toContain('Your 6th anniversary');
  });

  test("Today's question shows the question only", () => {
    expect(draw('ios', props('question'), 'systemMedium')).toContain('What made you smile today?');
    expect(draw('android', props('question'))).toContain('What made you smile today?');
  });

  test('the photo widget uses the cover file, or invites one', () => {
    expect(draw('ios', props('photo'), 'systemLarge')).toContain('file:///widgets/cover-1.jpg');
    expect(draw('ios', props('photo', { photo: null }), 'systemMedium')).toContain('Add a cover photo in EverUs.');
  });

  test('without a start date the counter invites the owner', () => {
    expect(draw('ios', props('days', { startDate: null }), 'systemSmall')).toContain('Your story starts here');
  });

  test('on Free the Plus widgets say so; Days together stays', () => {
    expect(draw('ios', props('question', {}, false), 'systemMedium')).toContain('EverUs Pro');
    expect(draw('ios', props('question', {}, false), 'systemMedium')).not.toContain('What made you smile today?');
    expect(draw('ios', props('days', {}, false), 'systemMedium')).toContain('2,107');
    expect(draw('android', props('photo', {}, false))).toContain('EverUs Pro');
  });

  test('the heart lamp glows red while a heart is waiting, and rests otherwise', () => {
    const waiting = draw('ios', props('lamp'), 'systemSmall');
    expect(waiting).toContain('#E0203F');
    expect(waiting).toContain('Alex sent you a heart');
    const resting = draw('ios', props('lamp', { heart: null }), 'systemSmall');
    expect(resting).not.toContain('#E0203F');
    expect(resting).toContain('Touch to light Alex’s');
    expect(draw('android', props('lamp'))).toContain('Alex sent you a heart');
    // Free keeps the lamp.
    expect(draw('ios', props('lamp', {}, false), 'systemSmall')).not.toContain('EverUs Pro');
  });

  test('Next plan counts down to the plan, or invites one', () => {
    const drawn = draw('ios', props('plan'), 'systemMedium');
    expect(drawn).toContain('Dinner at Lila’s');
    expect(drawn).toContain('days to go');
    expect(draw('ios', props('plan', { plans: [] }), 'systemSmall')).toContain('Nothing planned yet');
    expect(draw('android', props('plan'))).toContain('Dinner at Lila’s');
    expect(draw('ios', props('plan', {}, false), 'systemSmall')).toContain('EverUs Pro');
  });

  test('Love notes shows how many are unread', () => {
    const drawn = draw('ios', props('notes'), 'systemSmall');
    expect(drawn).toContain('2 unread love notes');
    expect(drawn).toContain('From Alex');
    expect(draw('ios', props('notes', { unreadNotes: 0 }), 'systemSmall')).toContain('No new love notes');
    expect(draw('ios', props('notes'), 'accessoryCircular')).toContain('envelope.fill');
  });

  test('Next visit counts down on the Home Screen and the Lock Screen, shows no places on the Lock Screen, and invites a visit when none is set', () => {
    const small = draw('ios', props('visit'), 'systemSmall');
    expect(small).toContain('Next visit'.toUpperCase());
    expect(small).toContain('"13"');
    expect(small).toContain('days to go');
    expect(small).toContain('Manila to Naga');
    expect(small).toContain('everus:///us/visits');
    expect(draw('ios', props('visit'), 'accessoryInline')).toContain('Together in 13 days');
    const rectangular = draw('ios', props('visit'), 'accessoryRectangular');
    expect(rectangular).toContain('13 days to go');
    expect(rectangular).not.toContain('Manila');
    expect(draw('ios', props('visit'), 'accessoryCircular')).toContain('"13"');
    expect(draw('ios', props('visit', { visits: { free: null, freeNote: null, plans: [] } }), 'systemSmall')).toContain('No visit planned yet');
    expect(draw('ios', props('visit', { visits: { free: '2026-11-22', freeNote: null, plans: [] } }), 'accessoryCircular')).toContain('heart.fill');
    expect(draw('android', props('visit'))).toContain('Manila to Naga');
  });

  test('Next visit is a Pro widget: Free sees the invitation, and the gallery shows a sample', () => {
    expect(draw('ios', props('visit', {}, false), 'systemSmall')).toContain('EverUs Pro');
    expect(draw('ios', props('visit', {}, false), 'systemSmall')).not.toContain('Manila');
    expect(draw('ios', { view: 'visit' } as EverUsWidgetProps, 'systemSmall')).toContain('"12"');
    expect(draw('android', { view: 'visit' } as EverUsWidgetProps)).toContain('days to go');
  });

  test('Quick actions are four links to the lamp, a new note, the question and a new memory, under the days together', () => {
    const drawn = draw('ios', props('actions'), 'systemMedium');
    for (const url of ['everus:///lamp', 'everus:///notes/new', 'everus:///connect/question', 'everus:///memory/new']) expect(drawn).toContain(url);
    for (const words of ['Send a heart', 'Write a note', 'Add a memory']) expect(drawn).toContain(words);
    expect(drawn).toContain('2,107 days together');
    // On Free it stays: what it opens is free.
    expect(draw('ios', props('actions', {}, false), 'systemMedium')).toContain('everus:///notes/new');
  });

  test('dark mode uses the dark palette', () => {
    expect(draw('ios', props('days'), 'systemSmall', 'dark')).toContain('#19171C');
    expect(draw('ios', props('days'), 'systemSmall', 'light')).toContain('#FAF7F2');
  });
});
