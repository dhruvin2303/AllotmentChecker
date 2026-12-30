import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';

export function ToastBanner() {
  const { toast } = useApp();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  if (!toast) return null;

  const bgByTone = {
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
    info: colors.primary,
  }[toast.tone];

  const iconByTone = {
    success: 'checkmark-circle',
    warning: 'alert-circle',
    danger: 'close-circle',
    info: 'information-circle',
  } as const;

  return (
    <View
      pointerEvents="none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom, 12) + 64 }]}
    >
      <View style={[styles.toast, { backgroundColor: bgByTone }]}>
        <Ionicons name={iconByTone[toast.tone]} size={18} color={toast.tone === 'info' ? colors.primaryText : '#FFFFFF'} />
        <Text style={[styles.text, toast.tone === 'info' && { color: colors.primaryText }]} numberOfLines={2}>
          {toast.text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    zIndex: 999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: Radii.pill,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
