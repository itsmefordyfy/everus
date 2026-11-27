import { createWidget } from 'expo-widgets';

import { EverUsWidgetLayout } from './components/everus-widget.android';
import type { EverUsWidgetProps } from './lib/widget-data';

/**
 * EverUs' nine widgets, one shared layout. The native build reads this file (each widget's `android.initialLayout`
 * in app.json) to store the layout, so a widget renders before the app is first opened; the app requires it
 * lazily (home-widgets.android.ts) to send each widget its data. The names must match app.json's `widgets` and
 * `WIDGET_NAMES` (written out here: this file is bundled on its own for the native build, where only relative
 * files resolve).
 */
export const daysWidget = createWidget<EverUsWidgetProps>('EverUsDays', EverUsWidgetLayout);
export const anniversaryWidget = createWidget<EverUsWidgetProps>('EverUsAnniversary', EverUsWidgetLayout);
export const photoWidget = createWidget<EverUsWidgetProps>('EverUsPhoto', EverUsWidgetLayout);
export const questionWidget = createWidget<EverUsWidgetProps>('EverUsQuestion', EverUsWidgetLayout);
export const lampWidget = createWidget<EverUsWidgetProps>('EverUsLamp', EverUsWidgetLayout);
export const planWidget = createWidget<EverUsWidgetProps>('EverUsPlan', EverUsWidgetLayout);
export const notesWidget = createWidget<EverUsWidgetProps>('EverUsNotes', EverUsWidgetLayout);
export const actionsWidget = createWidget<EverUsWidgetProps>('EverUsActions', EverUsWidgetLayout);
export const visitWidget = createWidget<EverUsWidgetProps>('EverUsVisit', EverUsWidgetLayout);
