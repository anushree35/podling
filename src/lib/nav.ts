import { router } from 'expo-router';

/** Go back, or to Home when the screen was opened directly (deep link, widget, refresh). */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
