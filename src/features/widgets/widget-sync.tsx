import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getDb } from '@/db/init';
import { onDataChanged } from '@/lib/data-changed';
import { useAppSelector } from '@/store/hooks';
import { selectAccent } from '@/store/settings-slice';

import { readWidgetSource } from './api/widget-source';
import { updateHomeWidgets } from './home-widgets';
import { buildWidgetTimeline } from './lib/widget-data';
import { widgetPhoto } from './widget-photo';

const DEBOUNCE_MS = 800;

export type WidgetSyncProps = {
  /**
   * Whether the couple's plan includes every widget (Plus). Free keeps the basic one (Days together); the others
   * say "EverUs Plus". Defaults to true until the gating task passes the real plan.
   */
  plus?: boolean;
};

/**
 * Headless, mounted once at the root (lead): keeps the Home Screen and Lock Screen widgets in step with the
 * app after every local or synced write (start date, names, cover photo), when the accent or plan changes, and
 * on each return to the app (a new week of daily entries from today). Everything is read from the phone's
 * database; the only network use is downloading a cover photo the partner set, once.
 */
export function WidgetSync({ plus = true }: WidgetSyncProps) {
  const accent = useAppSelector(selectAccent);

  useEffect(() => {
    if (process.env.EXPO_OS !== 'ios' && process.env.EXPO_OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    // Debounced: saving a memory or a profile fires several writes; redraw once afterwards.
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const now = new Date();
        readWidgetSource(getDb(), now, widgetPhoto)
          .then((source) => (cancelled ? undefined : updateHomeWidgets(buildWidgetTimeline(source, now, { accent, plus }))))
          .catch((error: unknown) => {
            if (__DEV__) console.warn('[widgets] update failed', error);
          });
      }, DEBOUNCE_MS);
    };
    refresh();
    const stopListening = onDataChanged(refresh);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      cancelled = true;
      stopListening();
      subscription.remove();
      if (timer) clearTimeout(timer);
    };
  }, [accent, plus]);

  return null;
}
