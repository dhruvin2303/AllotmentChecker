import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { FloatingGlassTabBar } from '@/src/components/FloatingGlassTabBar';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';

export default function TabLayout() {
  const { colors } = useAppTheme();
  const { profiles } = useApp();

  return (
    <Tabs
      tabBar={(props) => <FloatingGlassTabBar {...props} />}
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.tabBar,
        },
        headerTintColor: colors.text,
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'IPO',
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="allotment"
        options={{
          title: 'Allotment',
          headerTitle: 'Allotment Check',
        }}
      />
      <Tabs.Screen
        name="profiles"
        options={{
          title: 'Profile',
          headerTitleAlign: 'center',
          headerTitle: () => (
            <View style={styles.brandHeader}>
              <Image
                source={require('@/assets/images/icon.png')}
                style={styles.brandLogo}
                resizeMode="cover"
              />
              <Text style={[styles.brandTitle, { color: colors.text }]}>
                IPO Bar
              </Text>
            </View>
          ),
          tabBarBadge: profiles.length > 0 ? profiles.length : undefined,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogo: {
    width: 28,
    height: 28,
    borderRadius: 7,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
