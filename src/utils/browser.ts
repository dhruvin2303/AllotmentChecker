import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';
import { parseSafeHttpUrl } from './validators';

export async function openOfficialPortal(url: string): Promise<boolean> {
  const safeUrl = parseSafeHttpUrl(url);
  if (!safeUrl) return false;

  try {
    if (Platform.OS === 'web') {
      await Linking.openURL(safeUrl);
      return true;
    }
    await WebBrowser.openBrowserAsync(safeUrl, {
      toolbarColor: '#0F172A',
      controlsColor: '#6366F1',
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
    });
    return true;
  } catch {
    try {
      await Linking.openURL(safeUrl);
      return true;
    } catch {
      return false;
    }
  }
}
