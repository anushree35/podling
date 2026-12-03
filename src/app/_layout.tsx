import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Fraunces_600SemiBold, Fraunces_600SemiBold_Italic, Fraunces_700Bold, useFonts } from '@expo-google-fonts/fraunces';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider } from '@/lib/auth';
import { StoreProvider } from '@/lib/store';
import { C } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

/**
 * Navigation map
 *   (tabs)            Home · Arena · Coach
 *   record            full-screen camera → review → AI result
 *   shield            Recovery Shield sheet
 *   closet            dress the Gym Baby
 *   pod/new, pod/join start or join a pod
 *   leader/[id]       a Leader's profile: follow, join squad, clone split/cart
 *   grocery           the full grocery list
 *   onboarding        goals, conditions, food, cycle, Arena opt-in
 *   sign-in           magic-link sign in (sync)
 */
export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_600SemiBold_Italic,
    Fraunces_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);
  if (!loaded && !error) return null;

  return (
    <AuthProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="record" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="shield" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.72, 1], sheetGrabberVisible: true }} />
          <Stack.Screen name="closet" options={{ presentation: 'modal' }} />
          <Stack.Screen name="pod/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="pod/join" options={{ presentation: 'modal' }} />
          <Stack.Screen name="leader/[id]" />
          <Stack.Screen name="grocery" />
          <Stack.Screen name="onboarding" options={{ presentation: 'modal' }} />
          <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
        </Stack>
      </StoreProvider>
    </AuthProvider>
  );
}
