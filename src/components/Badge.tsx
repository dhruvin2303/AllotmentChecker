import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii } from '@/src/theme/tokens';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
  style?: ViewStyle;
}

export function Badge({ label, tone = 'neutral', dot = false, style }: BadgeProps) {
  const { colors } = useAppTheme();

  const paletteMap: Record<BadgeTone, { bg: string; fg: string }> = {
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    info: { bg: colors.infoSoft, fg: colors.info },
    primary: { bg: colors.primarySoft, fg: colors.primary },
    neutral: { bg: colors.surfaceSubtle, fg: colors.textSecondary },
  };

  const chosen = paletteMap[tone];

  return (
    <View style={[styles.container, { backgroundColor: chosen.bg }, style]}>
      {dot ? <View style={[styles.dot, { backgroundColor: chosen.fg }]} /> : null}
      <Text style={[styles.text, { color: chosen.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    gap: 5,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
