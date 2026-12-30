import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Tabs } from 'expo-router';
import { useAppTheme } from '@/src/context/ThemeContext';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_ICONS: Record<
  string,
  {
    active: keyof typeof Ionicons.glyphMap;
    inactive: keyof typeof Ionicons.glyphMap;
    label: string;
  }
> = {
  index: { active: 'rocket', inactive: 'rocket-outline', label: 'IPO' },
  allotment: {
    active: 'checkmark-done-circle',
    inactive: 'checkmark-done-circle-outline',
    label: 'Allotment',
  },
  profiles: { active: 'person', inactive: 'person-outline', label: 'Profile' },
};

const TRACK_PADDING = 5;

export function FloatingGlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  const { colors, isDark } = useAppTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const slideAnim = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    Animated.timing(slideAnim, {
      toValue: state.index,
      duration: 340,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    }).start();
  }, [slideAnim, state.index]);

  const count = state.routes.length;
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2);
  const pillWidth = count > 0 ? innerWidth / count : 0;

  const translateX = slideAnim.interpolate({
    inputRange: state.routes.map((_, i) => i),
    outputRange: state.routes.map((_, i) => i * pillWidth),
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const glassTrackBg = isDark
    ? 'rgba(18, 24, 33, 0.88)'
    : 'rgba(255, 255, 255, 0.92)';
  const glassTrackBorder = isDark
    ? 'rgba(148, 163, 184, 0.18)'
    : 'rgba(15, 23, 42, 0.10)';
  const activePillBg = isDark
    ? 'rgba(63, 74, 92, 0.72)'
    : 'rgba(226, 232, 240, 0.92)';
  const activePillBorder = isDark
    ? 'rgba(226, 232, 240, 0.30)'
    : 'rgba(15, 23, 42, 0.16)';

  const webBlur =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
        } as object)
      : null;

  const webSlideStyle =
    Platform.OS === 'web'
      ? ({
          transform: `translate3d(${state.index * pillWidth}px, 0, 0)`,
          transition:
            'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), background-color 240ms ease, border-color 240ms ease',
          willChange: 'transform',
        } as object)
      : null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outer,
        {
          paddingBottom: Math.max(insets.bottom, 10),
          backgroundColor: 'transparent',
        },
      ]}
    >
      <View
        onLayout={handleLayout}
        style={[
          styles.track,
          {
            backgroundColor: glassTrackBg,
            borderColor: glassTrackBorder,
            shadowColor: '#000',
            shadowOpacity: isDark ? 0.38 : 0.12,
          },
          webBlur,
        ]}
      >
        {/* Ultra-smooth GPU-accelerated sliding glass pill */}
        {pillWidth > 0 ? (
          Platform.OS === 'web' ? (
            <View
              pointerEvents="none"
              style={[
                styles.activePill,
                {
                  width: pillWidth,
                  backgroundColor: activePillBg,
                  borderColor: activePillBorder,
                },
                webSlideStyle,
              ]}
            />
          ) : (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.activePill,
                {
                  width: pillWidth,
                  backgroundColor: activePillBg,
                  borderColor: activePillBorder,
                  transform: [{ translateX }],
                },
              ]}
            />
          )
        ) : null}

        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const options = descriptors[route.key]?.options;
          const meta = TAB_ICONS[route.name] ?? {
            active: 'ellipse',
            inactive: 'ellipse-outline',
            label: options?.title || route.name,
          };
          const badge = options?.tabBarBadge;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const iconColor = isFocused ? colors.text : colors.textMuted;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              style={styles.tabItem}
            >
              <Ionicons
                name={isFocused ? meta.active : meta.inactive}
                size={17}
                color={iconColor}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: iconColor,
                    fontWeight: isFocused ? '700' : '600',
                  },
                  Platform.OS === 'web'
                    ? ({ transition: 'color 240ms ease' } as object)
                    : null,
                ]}
              >
                {meta.label}
              </Text>
              {badge !== undefined && badge !== null ? (
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: isFocused
                        ? colors.primary
                        : colors.primarySoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      {
                        color: isFocused ? colors.primaryText : colors.primary,
                      },
                    ]}
                  >
                    {badge}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    padding: TRACK_PADDING,
    height: 54,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 10,
  },
  activePill: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 999,
    zIndex: 1,
  },
  label: {
    fontSize: 13,
    letterSpacing: 0.1,
  },
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
});
