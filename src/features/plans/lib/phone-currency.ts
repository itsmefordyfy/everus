import { getLocales } from 'expo-localization';

import { normalizeCurrency } from './money';

/** The phone's own currency (its region's), for a new budget; US dollars when the phone doesn't say. */
export function phoneCurrency(): string {
  try {
    return normalizeCurrency(getLocales()[0]?.currencyCode) ?? 'USD';
  } catch {
    return 'USD';
  }
}
