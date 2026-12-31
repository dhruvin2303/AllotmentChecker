import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import { AppSplashScreen } from '@/src/components/AppSplashScreen';
import { ToastBanner } from '@/src/components/ToastBanner';
import { AppProvider, useApp } from '@/src/context/AppContext';
import { AppThemeProvider, useAppTheme } from '@/src/context/ThemeContext';

if (Platform.OS === 'web') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- native builds omit the web stylesheet
  require('@/src/theme/web.css');
}

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <AppProvider>
          <RootLayoutNav />
        </AppProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

function NotificationNavigation() {
  const response = Notifications.useLastNotificationResponse();
  const { hydrated, getIpoById } = useApp();
  useEffect(() => {
    if (!response || !hydrated) return;
    const id = response.notification.request.content.data?.ipoId;
    Notifications.clearLastNotificationResponse();
    if (typeof id === 'string' && getIpoById(id)) {
      router.push({ pathname: '/ipo/[id]', params: { id } });
    }
  }, [response, hydrated, getIpoById]);
  return null;
}

function RootLayoutNav() {
  const { colors, isDark } = useAppTheme();
  const { hydrated, storageAvailable } = useApp();
  const [showSplash, setShowSplash] = useState(true);

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.background,
        card: colors.tabBar,
        text: colors.text,
        border: colors.border,
        primary: colors.primary,
      },
    };
  }, [colors, isDark]);

  return (
    <ThemeProvider value={navTheme}>
      <View
        style={{
          flex: 1,
          backgroundColor: Platform.OS === 'web' ? (isDark ? '#171B20' : '#DFE4EA') : colors.background,
          alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
        }}
      >
        <View
          style={{
            flex: 1,
            width: '100%',
            maxWidth: Platform.OS === 'web' ? 460 : undefined,
            backgroundColor: colors.background,
            borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
            borderRightWidth: Platform.OS === 'web' ? 1 : 0,
            borderColor: colors.border,
          }}
        >
          {Platform.OS !== 'web' && <NotificationNavigation />}
          <StatusBar style={showSplash || isDark ? 'light' : 'dark'} />
          {!storageAvailable && (
            <Text style={{ padding: 12, color: colors.warning, backgroundColor: colors.surface }}>
              Local storage unavailable. Changes are temporary. Reopen the app to retry.
            </Text>
          )}
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.tabBar },
              headerTintColor: colors.text,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="ipo/[id]"
              options={{
                title: 'Allotment Check',
                headerBackTitle: 'IPOs',
              }}
            />
            <Stack.Screen
              name="settings"
              options={{
                title: 'Settings',
                headerBackTitle: 'Profile',
              }}
            />
            <Stack.Screen
              name="edit-profile"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'About' }} />
          </Stack>
          <ToastBanner />
          {showSplash ? (
            <AppSplashScreen
              ready={hydrated}
              onFinish={() => setShowSplash(false)}
            />
          ) : null}
        </View>
      </View>
    </ThemeProvider>
  );
}
