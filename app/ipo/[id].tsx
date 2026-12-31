import React, { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/src/components/Badge';
import { CompanyLogo } from '@/src/components/CompanyLogo';
import { ProfileFormModal } from '@/src/components/ProfileFormModal';
import { getRegistrar } from '@/src/data/registrars';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { AllotmentResultStatus, IpoStatus } from '@/src/types';
import {
  formatFullDate,
  formatRelativeAllotment,
  getIpoStatusMeta,
  getResultStatusMeta,
  maskPan,
} from '@/src/utils/validators';

export default function IpoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const {
    getIpoById,
    hydrated,
    liveFeed,
    profiles,
    watchedIpoIds,
    toggleWatchIpo,
    setIpoStatus,
    deleteCustomIpo,
    getResult,
    setResult,
    copyToClipboard,
    addProfile,
    showToast,
  } = useApp();

  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [sharesDraft, setSharesDraft] = useState<Record<string, string>>({});

  const ipo = id ? getIpoById(id) : undefined;

  if (!ipo) {
    return (
      <View style={[styles.missingWrap, { backgroundColor: colors.background }]}>
        <Ionicons name="alert-circle-outline" size={40} color={colors.textMuted} />
        <Text style={[styles.missingTitle, { color: colors.text }]}>{!hydrated || liveFeed.loading ? 'Loading IPO…' : 'IPO unavailable'}</Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>Back to IPOs</Text>
        </Pressable>
      </View>
    );
  }

  const registrar = getRegistrar(ipo.registrarId);
  const statusMeta = getIpoStatusMeta(ipo.status);
  const watched = watchedIpoIds.includes(ipo.id);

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

  const handleMarkStatus = (profileId: string, nextStatus: AllotmentResultStatus) => {
    if (nextStatus === 'allotted') {
      const draft = sharesDraft[profileId];
      const shares = draft === undefined ? getResult(ipo.id, profileId)?.sharesAllotted
        : draft ? Number(draft) : undefined;
      if (shares !== undefined && (!Number.isSafeInteger(shares) || shares <= 0)) {
        showToast('Enter a positive share count or leave it blank', 'warning');
        return;
      }
      setResult(ipo.id, profileId, 'allotted', { sharesAllotted: shares });
    } else {
      setResult(ipo.id, profileId, nextStatus);
    }
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen
        options={{
          title: ipo.symbol || 'Allotment Check',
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

      {/* Header Card */}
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
            <Text style={[styles.companyName, { color: colors.text }]}>{ipo.companyName}</Text>
            <Text style={[styles.registrarLine, { color: colors.textSecondary }]}>
              Registrar: <Text style={{ fontWeight: '700', color: colors.text }}>{registrar.isExchange ? 'Unconfirmed' : registrar.name}</Text>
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
          <InfoCell label="Allotment Date" value={formatRelativeAllotment(ipo.allotmentDate, ipo.status)} />
          <InfoCell label="Listing Date" value={formatFullDate(ipo.listingDate)} />
          <InfoCell label="Price Band" value={ipo.priceBand} />
          <InfoCell label="Lot Size" value={ipo.lotSize ? `${ipo.lotSize} shares` : 'TBA'} />
          <InfoCell label="Issue Size" value={ipo.issueSize} />
          <InfoCell label="Subscription" value={ipo.subscriptionTotal || '—'} />
        </View>

        {!ipo.isCustom && (
          <Text style={[styles.notes, { color: colors.textMuted }]}>
            {ipo.archived || !liveFeed.isLive ? 'Cached Groww record' : 'Groww calendar'} • {formatFullDate(ipo.createdAt.slice(0, 10))}
          </Text>
        )}
        {ipo.notes ? (
          <Text style={[styles.notes, { color: colors.textMuted }]}>{ipo.notes}</Text>
        ) : null}

        {/* Status Override Switcher */}
        {ipo.isCustom && <View style={styles.statusSwitchBlock}>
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
        </View>}

        <Pressable
          onPress={() => router.navigate({ pathname: '/(tabs)/allotment', params: { ipoId: ipo.id, section: 'check' } })}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: colors.primary, fontWeight: '800' }}>Open allotment checker →</Text>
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

      {/* Transparency Note */}
      <View
        style={[
          styles.captchaNote,
          { backgroundColor: colors.infoSoft, borderColor: colors.border },
        ]}
      >
        <Ionicons name="shield-checkmark" size={18} color={colors.info} />
        <Text style={[styles.captchaText, { color: colors.info }]}>
          Angel One entries are manual. Changes below are personal notes and never modify your broker account.
        </Text>
      </View>

      {/* Multi-Profile Checker Section */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Manual profile log ({profiles.length})
        </Text>
        <Pressable
          onPress={() => setShowAddProfile(true)}
          style={[styles.smallAddBtn, { backgroundColor: colors.primarySoft }]}
        >
          <Ionicons name="add" size={16} color={colors.primary} />
          <Text style={[styles.smallAddBtnText, { color: colors.primary }]}>Add PAN</Text>
        </Pressable>
      </View>

      {profiles.length === 0 ? (
        <View
          style={[
            styles.emptyProfiles,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="people-outline" size={32} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No PAN profiles saved</Text>
          <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
            Add yourself and family members to copy PANs in 1 tap and track every allotment result.
          </Text>
          <Pressable
            onPress={() => setShowAddProfile(true)}
            style={[styles.primaryBtn, { backgroundColor: colors.primary, paddingHorizontal: 20 }]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>Add First Profile</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: Spacing.md }}>
          {profiles.map((profile) => {
            const result = getResult(ipo.id, profile.id);
            const resultStatus = result?.status ?? 'pending';
            const resMeta = getResultStatusMeta(resultStatus);
            const isRevealed = Boolean(revealedIds[profile.id]);
            const sharesValue =
              sharesDraft[profile.id] ??
              (result?.sharesAllotted ? String(result.sharesAllotted) : '');

            return (
              <View
                key={profile.id}
                style={[
                  styles.profileCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      resultStatus === 'allotted'
                        ? colors.success
                        : resultStatus === 'not_allotted'
                        ? colors.danger
                        : colors.border,
                    borderWidth: resultStatus === 'pending' ? 1 : 1.5,
                  },
                ]}
              >
                <View style={styles.profileTop}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.profileTitleRow}>
                      <Text style={[styles.profileLabel, { color: colors.text }]}>
                        {profile.label}
                      </Text>
                      <Badge label={resMeta.label} tone={resMeta.tone} />
                    </View>
                    <View style={styles.panInline}>
                      <Text style={[styles.panText, { color: colors.textSecondary }]}>
                        {isRevealed ? profile.pan : maskPan(profile.pan)}
                      </Text>
                      <Pressable
                        onPress={() =>
                          setRevealedIds((prev) => ({
                            ...prev,
                            [profile.id]: !prev[profile.id],
                          }))
                        }
                        hitSlop={8}
                      >
                        <Ionicons
                          name={isRevealed ? 'eye-off-outline' : 'eye-outline'}
                          size={15}
                          color={colors.textMuted}
                        />
                      </Pressable>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => copyToClipboard(profile.pan, `${profile.label} PAN`)}
                    style={[styles.copyPanBtn, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="copy-outline" size={14} color={colors.primaryText} />
                    <Text style={[styles.copyPanText, { color: colors.primaryText }]}>Copy PAN</Text>
                  </Pressable>
                </View>

                {/* Optional quick copies */}
                {profile.dpClientId || profile.applicationNumber ? (
                  <View style={styles.quickCopies}>
                    {profile.dpClientId ? (
                      <Pressable
                        onPress={() =>
                          copyToClipboard(profile.dpClientId!, `${profile.label} DP/Client ID`)
                        }
                        style={[
                          styles.miniCopy,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        ]}
                      >
                        <Ionicons name="copy-outline" size={12} color={colors.primary} />
                        <Text style={[styles.miniCopyText, { color: colors.textSecondary }]}>
                          Copy DP ID
                        </Text>
                      </Pressable>
                    ) : null}
                    {profile.applicationNumber ? (
                      <Pressable
                        onPress={() =>
                          copyToClipboard(
                            profile.applicationNumber!,
                            `${profile.label} App No`
                          )
                        }
                        style={[
                          styles.miniCopy,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        ]}
                      >
                        <Ionicons name="copy-outline" size={12} color={colors.primary} />
                        <Text style={[styles.miniCopyText, { color: colors.textSecondary }]}>
                          Copy App No
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                {/* Shares input when allotted or drafting */}
                <View style={styles.sharesRow}>
                  <Text style={[styles.sharesLabel, { color: colors.textMuted }]}>
                    Shares (if allotted):
                  </Text>
                  <TextInput
                    value={sharesValue}
                    onChangeText={(t) =>
                      setSharesDraft((prev) => ({
                        ...prev,
                        [profile.id]: t.replace(/[^0-9]/g, ''),
                      }))
                    }
                    keyboardType="number-pad"
                    style={[
                      styles.sharesInput,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                </View>

                {/* Result Toggle Buttons */}
                <View style={styles.resultButtons}>
                  <Pressable
                    onPress={() => handleMarkStatus(profile.id, 'allotted')}
                    style={[
                      styles.resBtn,
                      {
                        backgroundColor:
                          resultStatus === 'allotted'
                            ? colors.success
                            : colors.successSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={resultStatus === 'allotted' ? '#0F1318' : colors.success}
                    />
                    <Text
                      style={[
                        styles.resBtnText,
                        { color: resultStatus === 'allotted' ? '#0F1318' : colors.success },
                      ]}
                    >
                      Allotted
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleMarkStatus(profile.id, 'not_allotted')}
                    style={[
                      styles.resBtn,
                      {
                        backgroundColor:
                          resultStatus === 'not_allotted'
                            ? colors.danger
                            : colors.dangerSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name="close-circle"
                      size={16}
                      color={resultStatus === 'not_allotted' ? '#FFFFFF' : colors.danger}
                    />
                    <Text
                      style={[
                        styles.resBtnText,
                        {
                          color:
                            resultStatus === 'not_allotted' ? '#FFFFFF' : colors.danger,
                        },
                      ]}
                    >
                      Not Allotted
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleMarkStatus(profile.id, 'pending')}
                    style={[
                      styles.resBtnSmall,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="refresh" size={16} color={colors.textMuted} />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <ProfileFormModal
        visible={showAddProfile}
        onClose={() => setShowAddProfile(false)}
        onSave={(data) => addProfile(data)}
      />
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
  portalActions: {
    gap: Spacing.sm,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: Radii.md,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13.5,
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
  captchaNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  captchaText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
    fontWeight: '500',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  smallAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  smallAddBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyProfiles: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing.xs,
  },
  profileCard: {
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  profileTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  profileLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  panInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  panText: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  copyPanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radii.md,
  },
  copyPanText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  quickCopies: {
    flexDirection: 'row',
    gap: 8,
  },
  miniCopy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  miniCopyText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  sharesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginTop: 2,
  },
  sharesLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sharesInput: {
    width: 90,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
    textAlign: 'right',
    fontSize: 13.5,
    fontWeight: '700',
  },
  resultButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  resBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radii.md,
  },
  resBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  resBtnSmall: {
    width: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.md,
    borderWidth: 1,
  },
});
