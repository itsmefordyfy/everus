import type { WidgetTimelineEntry } from './lib/widget-data';

/** Home Screen widgets exist on iPhone (WidgetKit) and Android (launcher widgets); elsewhere there's nothing to update. */
export async function updateHomeWidgets(_entries: WidgetTimelineEntry[]): Promise<void> {}
