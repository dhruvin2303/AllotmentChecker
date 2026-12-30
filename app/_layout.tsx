import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

if (Platform.OS === 'web') {
  require('@/src/theme/web.css');
}

import { AppSplashScreen } from '@/src/components/AppSplashScreen';
import { ToastBanner } from '@/src/components/ToastBanner';
import { AppProvider, useApp } from '@/src/context/AppContext';
import { AppThemeProvider, useAppTheme } from '@/src/context/ThemeContext';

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

function RootLayoutNav() {
  const { colors, isDark } = useAppTheme();
  const { hydrated } = useApp();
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
          backgroundColor: Platform.OS === 'web' ? (isDark ? '#0B0E11' : '#E2E8F0') : colors.background,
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
          <StatusBar style={showSplash || isDark ? 'light' : 'dark'} />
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
