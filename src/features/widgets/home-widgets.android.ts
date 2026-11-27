import { requireOptionalNativeModule } from 'expo';
import type { Widget } from 'expo-widgets';

import type { EverUsWidgetProps, WidgetTimelineEntry, WidgetView } from './lib/widget-data';

type Widgets = Record<WidgetView, Widget<EverUsWidgetProps>>;

let cached: Widgets | null | undefined;

/** Lazily, as on iOS: a build without expo-widgets' Android side (`enableAndroid` off, or an older build) skips the widgets. */
function homeWidgets(): Widgets | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (!requireOptionalNativeModule('ExpoWidgets')) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require('./everus-widgets.android') as Record<'daysWidget' | 'anniversaryWidget' | 'photoWidget' | 'questionWidget' | 'lampWidget' | 'planWidget' | 'notesWidget' | 'actionsWidget' | 'visitWidget', Widget<EverUsWidgetProps>>;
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
    if (__DEV__) console.warn('Home Screen widgets could not be set up', error);
  }
  return cached;
}

/**
 * Android has no timelines in expo-widgets 58 (`updateTimeline` is iOS only, and the widgets have no update
 * period): each widget gets today's props now. The runner refreshes on every launch, return to the app and
 * data change, so after a midnight with the app unopened the count stays a day behind until the next refresh.
 */
export async function updateHomeWidgets(entries: WidgetTimelineEntry[]): Promise<void> {
  const widgets = homeWidgets();
  const today = entries[0];
  if (!widgets || !today) return;
  for (const view of Object.keys(widgets) as WidgetView[]) {
    try {
      widgets[view].updateSnapshot({ ...today.props, view });
    } catch (error) {
      if (__DEV__) console.warn(`The ${view} widget could not be updated`, error);
    }
  }
}
