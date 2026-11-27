import { useEffect } from 'react';
import { AppState } from 'react-native';

import { localDay } from '@/lib/dates';
import { onReportedError } from '@/lib/monitoring';
import { useAppDispatch } from '@/store/hooks';

import { appForeground, errorNoted } from '../review-slice';

/**
 * Counts the days and sessions EverUs is opened, and the errors it reports, for the rating rules. Mounted once in the root
 * layout. Counts only (days, sessions, how many errors), never what happened in them.
 */
export function ReviewTracker() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const opened = () => dispatch(appForeground({ today: localDay(new Date()), now: Date.now() }));
    opened();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') opened();
    });
    const stopErrors = onReportedError(() => dispatch(errorNoted(localDay(new Date()))));
    return () => {
      subscription.remove();
      stopErrors();
    };
  }, [dispatch]);
  return null;
}
