import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

/** Opens a web page in the in-app browser (a sheet on iPhone, a Custom Tab on Android); falls back to the system browser. */
export async function openLink(url: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    // A build without the module, or no browser to show it: hand the address to the system.
    await Linking.openURL(url).catch(() => undefined);
  }
}
