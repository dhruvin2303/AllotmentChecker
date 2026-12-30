import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getRegistrar } from '@/src/data/registrars';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { IpoItem } from '@/src/types';
import {
  formatRelativeAllotment,
  formatShortDate,
  getIpoStatusMeta,
} from '@/src/utils/validators';
import { Badge } from './Badge';

interface IpoCardProps {
  ipo: IpoItem;
  watched: boolean;
  profilesCount: number;
  summary: {
    allotted: number;
    notAllotted: number;
    pending: number;
    checked: number;
  };
  onPress: () => void;
  onToggleWatch: () => void;
}

export function IpoCard({
  ipo,
  watched,
  profilesCount,
  summary,
  onPress,
  onToggleWatch,
}: IpoCardProps) {
  const { colors } = useAppTheme();
  const registrar = getRegistrar(ipo.registrarId);
  const statusMeta = getIpoStatusMeta(ipo.status);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: ipo.status === 'declared' ? colors.success : colors.border,
          borderWidth: ipo.status === 'declared' ? 1.25 : 1,
          opacity: pressed ? 0.94 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <View style={styles.badgeRow}>
            <Badge label={statusMeta.label} tone={statusMeta.tone} dot />
            <Badge
              label={ipo.category}
              tone={ipo.category === 'Mainboard' ? 'primary' : 'neutral'}
            />
            {ipo.isSample ? <Badge label="Sample" tone="neutral" /> : null}
          </View>
          <Text style={[styles.companyName, { color: colors.text }]} numberOfLines={2}>
            {ipo.companyName}
          </Text>
          <Text style={[styles.registrarText, { color: colors.textMuted }]} numberOfLines={1}>
            Registrar: <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>{registrar.shortName}</Text>
            {ipo.subscriptionTotal ? `  •  Sub ${ipo.subscriptionTotal}` : ''}
          </Text>
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onToggleWatch();
          }}
          hitSlop={10}
          style={[
            styles.watchBtn,
            {
              backgroundColor: watched ? colors.primarySoft : colors.surfaceSubtle,
              borderColor: watched ? colors.primary : colors.border,
            },
          ]}
          accessibilityLabel={watched ? 'Remove watch alert' : 'Watch for allotment'}
        >
          <Ionicons
            name={watched ? 'notifications' : 'notifications-outline'}
            size={18}
            color={watched ? colors.primary : colors.textMuted}
          />
        </Pressable>
      </View>

      <View
        style={[
          styles.metaGrid,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
        ]}
      >
        <View style={styles.metaCell}>
          <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Allotment</Text>
          <Text style={[styles.metaValue, { color: colors.text }]} numberOfLines={1}>
            {formatRelativeAllotment(ipo.allotmentDate, ipo.status)}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.metaCell}>
          <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Price Band</Text>
          <Text style={[styles.metaValue, { color: colors.text }]} numberOfLines={1}>
            {ipo.priceBand}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.metaCell}>
          <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Listing</Text>
          <Text style={[styles.metaValue, { color: colors.text }]} numberOfLines={1}>
            {formatShortDate(ipo.listingDate)}
          </Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        {profilesCount > 0 && summary.checked > 0 ? (
          <View style={styles.resultSummary}>
            <Ionicons
              name={summary.allotted > 0 ? 'checkmark-circle' : 'time-outline'}
              size={15}
              color={summary.allotted > 0 ? colors.success : colors.textMuted}
            />
            <Text style={[styles.resultText, { color: colors.textSecondary }]}>
              {summary.allotted > 0 ? `${summary.allotted} Allotted` : `${summary.checked} Checked`}
              {` • ${summary.checked}/${profilesCount} profiles`}
            </Text>
          </View>
        ) : (
          <Text style={[styles.resultText, { color: colors.textMuted }]}>
            {profilesCount > 0
              ? `Ready to check ${profilesCount} saved ${profilesCount === 1 ? 'profile' : 'profiles'}`
              : 'Add a PAN profile for 1-tap checking'}
          </Text>
        )}

        <View style={styles.ctaRow}>
          <Text style={[styles.ctaText, { color: colors.primary }]}>
            {ipo.status === 'declared' ? 'Check Now' : 'Details'}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: 5,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  companyName: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 22,
  },
  registrarText: {
    fontSize: 12.5,
  },
  watchBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  metaCell: {
    flex: 1,
    gap: 2,
    paddingHorizontal: 4,
  },
  divider: {
    width: 1,
    height: 26,
  },
  metaLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  resultText: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ctaText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
