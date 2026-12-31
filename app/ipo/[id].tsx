import React from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/src/components/Badge';
import { CompanyLogo } from '@/src/components/CompanyLogo';
import { getRegistrar } from '@/src/data/registrars';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { IpoStatus } from '@/src/types';
import {
  formatFullDate,
  formatRelativeAllotment,
  getIpoStatusMeta,
} from '@/src/utils/validators';

export default function IpoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const {
    getIpoById,
    hydrated,
    liveFeed,
    watchedIpoIds,
    toggleWatchIpo,
    setIpoStatus,
    deleteCustomIpo,
  } = useApp();

  const ipo = id ? getIpoById(id) : undefined;

  if (!ipo) {
    return (
      <View style={[styles.missingWrap, { backgroundColor: colors.background }]}>
        <Ionicons name="alert-circle-outline" size={40} color={colors.textMuted} />
        <Text style={[styles.missingTitle, { color: colors.text }]}>
          {!hydrated || liveFeed.loading ? 'Loading IPO…' : 'IPO unavailable'}
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
            Back to IPOs
          </Text>
        </Pressable>
      </View>
    );
  }

  const registrar = getRegistrar(ipo.registrarId);
  const statusMeta = getIpoStatusMeta(ipo.status);
  const watched = watchedIpoIds.includes(ipo.id);
  const sourceLabel = liveFeed.source === 'indianapi' ? 'IndianAPI' : 'Groww';

  const handleDeleteCustom = () => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Delete this IPO and its results?')) return;
      deleteCustomIpo(ipo.id);
      router.back();
      return;
    }
    Alert.alert(
      `Remove "${ipo.companyName}"?`,
      'This deletes the custom IPO and all logged allotment results for it.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteCustomIpo(ipo.id);
            router.back();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen
        options={{
          title: ipo.symbol || 'IPO Details',
          headerRight: () => (
            <Pressable onPress={() => toggleWatchIpo(ipo.id)} hitSlop={10}>
              <Ionicons
                name={watched ? 'notifications' : 'notifications-outline'}
                size={22}
                color={watched ? colors.primary : colors.text}
              />
            </Pressable>
          ),
        }}
      />

      {/* IPO Information Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.badges}>
          <Badge label={statusMeta.label} tone={statusMeta.tone} dot />
          <Badge
            label={ipo.category}
            tone={ipo.category === 'Mainboard' ? 'primary' : 'neutral'}
          />
          {ipo.isCustom ? <Badge label="Custom" tone="info" /> : null}
        </View>

        <View style={styles.headerTopRow}>
          <CompanyLogo
            id={ipo.id}
            name={ipo.companyName}
            logoUrl={ipo.logoUrl}
            size={56}
            radius={14}
            borderColor={colors.border}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.companyName, { color: colors.text }]}>
              {ipo.companyName}
            </Text>
            <Text style={[styles.registrarLine, { color: colors.textSecondary }]}>
              Registrar:{' '}
              <Text style={{ fontWeight: '700', color: colors.text }}>
                {registrar.isExchange ? 'Unconfirmed' : registrar.name}
              </Text>
            </Text>
          </View>
        </View>

        {/* Key Info Grid */}
        <View
          style={[
            styles.infoGrid,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          ]}
        >
          <InfoCell label="Opens" value={formatFullDate(ipo.openDate)} />
          <InfoCell label="Closes" value={formatFullDate(ipo.closeDate)} />
          <InfoCell
            label="Allotment Date"
            value={formatRelativeAllotment(ipo.allotmentDate, ipo.status)}
          />
          <InfoCell label="Listing Date" value={formatFullDate(ipo.listingDate)} />
          <InfoCell label="Price Band" value={ipo.priceBand} />
          <InfoCell
            label="Lot Size"
            value={ipo.lotSize ? `${ipo.lotSize} shares` : 'TBA'}
          />
          <InfoCell label="Issue Size" value={ipo.issueSize} />
          <InfoCell label="Subscription" value={ipo.subscriptionTotal || '—'} />
        </View>

        {!ipo.isCustom && (
          <Text style={[styles.notes, { color: colors.textMuted }]}>
            {ipo.archived || !liveFeed.isLive
              ? `Cached ${sourceLabel} record`
              : `${sourceLabel} calendar`}{' '}
            • {formatFullDate(ipo.createdAt.slice(0, 10))}
          </Text>
        )}
        {ipo.notes ? (
          <Text style={[styles.notes, { color: colors.textMuted }]}>{ipo.notes}</Text>
        ) : null}

        {/* Status Override Switcher for Custom IPOs */}
        {ipo.isCustom && (
          <View style={styles.statusSwitchBlock}>
            <Text style={[styles.subLabel, { color: colors.textMuted }]}>
              UPDATE MANUAL DECLARATION STATUS
            </Text>
            <View style={styles.statusBtnRow}>
              {(
                [
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'awaiting', label: 'Awaiting' },
                  { id: 'declared', label: 'Allotment Out' },
                ] as { id: IpoStatus; label: string }[]
              ).map((opt) => {
                const active = ipo.status === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setIpoStatus(ipo.id, opt.id)}
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: active
                          ? opt.id === 'declared'
                            ? colors.success
                            : opt.id === 'awaiting'
                            ? colors.warning
                            : colors.info
                          : colors.surfaceSubtle,
                        borderColor: active ? 'transparent' : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: active ? '#0F1318' : colors.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <Pressable
          onPress={() =>
            router.navigate({
              pathname: '/(tabs)/allotment',
              params: { ipoId: ipo.id, section: 'check' },
            })
          }
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: colors.primary, fontWeight: '800' }}>
            Open allotment checker →
          </Text>
        </Pressable>

        {ipo.isCustom ? (
          <Pressable onPress={handleDeleteCustom} style={styles.deleteLink}>
            <Ionicons name="trash-outline" size={15} color={colors.danger} />
            <Text style={[styles.deleteLinkText, { color: colors.danger }]}>
              Remove Custom IPO
            </Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.infoCell}>
      <Text style={[styles.infoCellLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoCellValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: 44,
  },
  missingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Radii.pill,
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  companyName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  registrarLine: {
    fontSize: 13.5,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.sm,
  },
  infoCell: {
    width: '50%',
    padding: Spacing.sm,
    gap: 2,
  },
  infoCellLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  infoCellValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  notes: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  statusSwitchBlock: {
    gap: 6,
  },
  subLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  statusBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  deleteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingTop: 4,
  },
  deleteLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
