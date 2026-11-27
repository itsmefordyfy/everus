import { Linking } from 'react-native';

import { APP_STORE_URL } from '@/constants/legal';

/**
 * EverUs's store page with the review form open (Settings → About → Rate EverUs). Null where there is no listing yet
 * (Android), so the row hides there.
 */
export function storeReviewUrl(): string | null {
  return process.env.EXPO_OS === 'ios' ? `${APP_STORE_URL}${APP_STORE_URL.includes('?') ? '&' : '?'}action=write-review` : null;
}

/** Opens the store page. A tap from the couple, so it never uses up the stores' limited review sheet. */
export async function openStoreReview(url: string): Promise<void> {
  await Linking.openURL(url);
}
