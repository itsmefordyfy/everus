import { requireOptionalNativeModule } from 'expo';
import type { Widget } from 'expo-widgets';

import type { EverUsWidgetProps, WidgetTimelineEntry, WidgetView } from './lib/widget-data';

type Widgets = Record<WidgetView, Widget<EverUsWidgetProps>>;

let cached: Widgets | null | undefined;

/**
 * expo-widgets looks up its native module as soon as it's imported, and a build made before the widgets were
 * added doesn't have it: the widgets load lazily, only when the module is there (CarMind's, Pawfetti's and
 * Bubblie's lesson), so such a build skips them instead of crashing.
 */
function homeWidgets(): Widgets | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (!requireOptionalNativeModule('ExpoWidgets')) return cached;
  try {
    // babel-preset-expo turns the `'widget'` layout function into the source string WidgetKit runs, but only when
    // Metro was started (with -c) after expo-widgets was installed. A function here means a stale Metro: creating
    // the widgets would throw at module scope (seen on the simulator, 2026-11-22), so skip them and say so.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { EverUsWidgetLayout } = require('./components/everus-widget.ios') as { EverUsWidgetLayout: unknown };
    if (typeof EverUsWidgetLayout !== 'string') {
      if (__DEV__) console.warn('Home Screen widgets are off: restart Metro with `npx expo start -c` so it transforms the widget layout.');
      return cached;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require('./everus-widgets.ios') as Record<'daysWidget' | 'anniversaryWidget' | 'photoWidget' | 'questionWidget' | 'lampWidget' | 'planWidget' | 'notesWidget' | 'actionsWidget' | 'visitWidget', Widget<EverUsWidgetProps>>;
    cached = {
      days: loaded.daysWidget,
      anniversary: loaded.anniversaryWidget,
      photo: loaded.photoWidget,
      question: loaded.questionWidget,
      lamp: loaded.lampWidget,
      plan: loaded.planWidget,
      notes: loaded.notesWidget,
      actions: loaded.actionsWidget,
      visit: loaded.visitWidget,
    };
  } catch (error) {
    // Also a Metro started before expo-widgets was installed (the layout wasn't turned into source): restart it with -c.
    if (__DEV__) console.warn('Home Screen widgets could not be set up', error);
  }
  return cached;
}

/** Each widget gets the week of entries, told which view it is; WidgetKit switches entries at each midnight by itself. */
export async function updateHomeWidgets(entries: WidgetTimelineEntry[]): Promise<void> {
  const widgets = homeWidgets();
  if (!widgets) return;
  for (const view of Object.keys(widgets) as WidgetView[]) {
    try {
      widgets[view].updateTimeline(entries.map(({ date, props }) => ({ date, props: { ...props, view } })));
    } catch (error) {
      if (__DEV__) console.warn(`The ${view} widget could not be updated`, error);
    }
  }
}
