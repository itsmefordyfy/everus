/**
 * Home Screen and Lock Screen widgets (expo-widgets): Days together, Next anniversary, Couple photo, Today's question,
 * Heart lamp, Next plan, Love notes, Quick actions and Next visit (Long distance, Pro). Mount `<WidgetSync />` once at the root.
 */
export { WidgetSync, type WidgetSyncProps } from './widget-sync';
export { WIDGET_NAMES, FREE_WIDGETS, type WidgetView } from './lib/widget-data';

/** Plus surfaces for the gating task (pass the plan to `<WidgetSync plus={…} />`; nothing else to wire). */
export const PLUS_SURFACES: readonly { surface: string; note: string }[] = [
  { surface: 'widget:anniversary', note: 'Next anniversary widget (Home Screen and Lock Screen): shows "EverUs Plus" on Free' },
  { surface: 'widget:photo', note: 'Couple photo widget: shows "EverUs Plus" on Free' },
  { surface: 'widget:question', note: "Today's question widget: shows \"EverUs Plus\" on Free" },
  { surface: 'widget:visit', note: 'Next visit widget (Home Screen and Lock Screen): shows "EverUs Pro" on Free' },
];
