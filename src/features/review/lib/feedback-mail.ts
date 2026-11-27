import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Linking, Platform } from 'react-native';

import { LEGAL_URLS, SUPPORT_EMAIL } from '@/constants/legal';
import { openLink } from '@/lib/open-link';

import { RATING_COPY } from './rating-copy';

/** App version, OS and phone model under the message, so a bug report can be traced. Nothing about the couple. */
function deviceDetails(): string {
  return [`EverUs ${Constants.expoConfig?.version ?? ''}`.trim(), `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Device.osVersion ?? Platform.Version}`, Device.modelName].filter(Boolean).join(' · ');
}

/**
 * Opens the phone's mail app with a message to EverUs's support address, subject and opening line filled in. The couple
 * writes and sends it themselves, so nothing they type is stored or sent by the app. Returns whether a mail app opened; when none
 * can (no account, a tablet without Mail), the Support page opens instead.
 */
export async function writeToUs(): Promise<boolean> {
  return composeSupportMail(RATING_COPY.mailSubject, RATING_COPY.mailBody);
}

/** The same, for any subject and message (Settings → About → Send feedback): the device line is added under the message. */
export async function composeSupportMail(subject: string, message: string, extraDetails: string[] = []): Promise<boolean> {
  const body = `${message}\n\n\n—\n${[...extraDetails, deviceDetails()].join('\n')}`;
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    await openLink(LEGAL_URLS.support);
    return false;
  }
}
