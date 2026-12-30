import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/src/components/Badge';
import { ProfileFormModal } from '@/src/components/ProfileFormModal';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { ApplicantProfile } from '@/src/types';
import { maskPan } from '@/src/utils/validators';

export default function ProfilesScreen() {
  const { colors } = useAppTheme();
  const {
    profiles,
    activeProfile,
    results,
    watchOnly,
    setWatchOnly,
    addProfile,
    updateProfile,
    deleteProfile,
    setActiveProfileId,
    copyToClipboard,
    getProfileStats,
    resetAllData,
  } = useApp();

  const summaryStats = useMemo(() => {
    const vals = Object.values(results);
    return {
      allotted: vals.filter((r) => r.status === 'allotted').length,
      notAllotted: vals.filter((r) => r.status === 'not_allotted').length,
      checked: vals.filter((r) => r.status !== 'pending').length,
    };
  }, [results]);

  const confirmClear = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Clear all saved profiles, IPOs, watchlist and results?')) resetAllData();
      return;
    }
    Alert.alert(
      'Clear local data?',
      'Delete all saved profiles, IPOs, watchlist and results?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear local data', style: 'destructive', onPress: () => resetAllData() },
      ]
    );
  };

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<ApplicantProfile | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const confirmDelete = (profile: ApplicantProfile) => {
    if (Platform.OS === 'web') {
      if (window.confirm('Remove profile and its results?')) deleteProfile(profile.id);
      return;
    }
    Alert.alert(
      `Remove "${profile.label}"?`,
      'This deletes the saved PAN profile and its allotment result logs from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => deleteProfile(profile.id) },
      ]
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={profiles}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View
              style={[
                styles.securityCard,
                { backgroundColor: colors.infoSoft, borderColor: colors.border },
              ]}
            >
              <Ionicons name="lock-closed" size={20} color={colors.info} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.securityTitle, { color: colors.text }]}>
                  Local PAN profiles
                </Text>
                <Text style={[styles.securityDesc, { color: colors.textSecondary }]}>
                  Save family PANs, Demat IDs, and application numbers locally for 1-tap copy on allotment day. Copies and backups may contain sensitive data.
                </Text>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Saved Profiles ({profiles.length})
              </Text>
              <Pressable
                onPress={() => {
                  setEditing(null);
                  setModalVisible(true);
                }}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="person-add" size={16} color={colors.primaryText} />
                <Text style={[styles.addBtnText, { color: colors.primaryText }]}>Add Profile</Text>
              </Pressable>
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
        renderItem={({ item }) => {
          const isRevealed = Boolean(revealedIds[item.id]);
          const isActive = activeProfile?.id === item.id;
          const stats = getProfileStats(item.id);

          return (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: isActive ? colors.primary : colors.border,
                  borderWidth: isActive ? 1.5 : 1,
                },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={styles.identity}>
                  <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[styles.avatarText, { color: colors.primary }]}>
                      {item.label.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
                        {item.label}
                      </Text>
                      {isActive ? <Badge label="Quick Copy" tone="primary" /> : null}
                      {item.dematType !== 'Not Set' ? (
                        <Badge label={item.dematType} tone="neutral" />
                      ) : null}
                    </View>
                    {item.fullName ? (
                      <Text style={[styles.fullName, { color: colors.textMuted }]}>
                        {item.fullName}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.iconActions}>
                  <Pressable
                    onPress={() => {
                      setEditing(item);
                      setModalVisible(true);
                    }}
                    hitSlop={8}
                    style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
                  >
                    <Ionicons name="pencil" size={15} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDelete(item)}
                    hitSlop={8}
                    style={[styles.iconBtn, { backgroundColor: colors.dangerSoft }]}
                  >
                    <Ionicons name="trash-outline" size={15} color={colors.danger} />
                  </Pressable>
                </View>
              </View>

              {/* PAN Display Row */}
              <View
                style={[
                  styles.credentialRow,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.credLabel, { color: colors.textMuted }]}>PAN NUMBER</Text>
                  <Text style={[styles.credValue, { color: colors.text }]}>
                    {isRevealed ? item.pan : maskPan(item.pan)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => toggleReveal(item.id)}
                  hitSlop={8}
                  style={[styles.smallBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                >
                  <Ionicons
                    name={isRevealed ? 'eye-off-outline' : 'eye-outline'}
                    size={16}
                    color={colors.textSecondary}
                  />
                </Pressable>
                <Pressable
                  onPress={() => copyToClipboard(item.pan, `${item.label} PAN`)}
                  style={[styles.copyBtn, { backgroundColor: colors.primary }]}
                >
                  <Ionicons name="copy-outline" size={14} color={colors.primaryText} />
                  <Text style={[styles.copyBtnText, { color: colors.primaryText }]}>Copy</Text>
                </Pressable>
              </View>

              {/* Optional DP / App No quick copy rows */}
              {item.dpClientId || item.applicationNumber ? (
                <View style={styles.extrasRow}>
                  {item.dpClientId ? (
                    <Pressable
                      onPress={() =>
                        copyToClipboard(item.dpClientId!, `${item.label} DP/Client ID`)
                      }
                      style={[
                        styles.extraChip,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      ]}
                    >
                      <Ionicons name="copy-outline" size={13} color={colors.primary} />
                      <Text
                        style={[styles.extraChipText, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        DP: {item.dpClientId}
                      </Text>
                    </Pressable>
                  ) : null}
                  {item.applicationNumber ? (
                    <Pressable
                      onPress={() =>
                        copyToClipboard(
                          item.applicationNumber!,
                          `${item.label} App No`
                        )
                      }
                      style={[
                        styles.extraChip,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      ]}
                    >
                      <Ionicons name="copy-outline" size={13} color={colors.primary} />
                      <Text
                        style={[styles.extraChipText, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        App: {item.applicationNumber}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {item.brokerNote ? (
                <Text style={[styles.brokerNote, { color: colors.textMuted }]}>
                  {item.brokerNote}
                </Text>
              ) : null}

              <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                <Text style={[styles.statsText, { color: colors.textMuted }]}>
                  {stats.checked > 0
                    ? `${stats.allotted} allotted • ${stats.checked} checked`
                    : 'No results logged yet'}
                </Text>

                {!isActive ? (
                  <Pressable onPress={() => setActiveProfileId(item.id)}>
                    <Text style={[styles.setActiveText, { color: colors.primary }]}>
                      Set as Quick Copy
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.setActiveText, { color: colors.success }]}>
                    Active in Allotment tab
                  </Text>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="people-outline" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No profiles saved yet
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              Add yourself and family members once so checking allotment across multiple PANs takes seconds.
            </Text>
            <Pressable
              onPress={() => {
                setEditing(null);
                setModalVisible(true);
              }}
              style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="add" size={18} color={colors.primaryText} />
              <Text style={[styles.addBtnText, { color: colors.primaryText }]}>Add First Profile</Text>
            </Pressable>
          </View>
        }
        ListFooterComponent={
          <View style={styles.footerBlock}>
            {/* Allotment Summary */}
            <View
              style={[
                styles.prefsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.prefsTitle, { color: colors.text }]}>
                Allotment Summary
              </Text>
              <View style={styles.summaryRow}>
                <View style={[styles.summaryBox, { backgroundColor: colors.infoSoft }]}>
                  <Text style={[styles.summaryValue, { color: colors.info }]}>
                    {summaryStats.checked}
                  </Text>
                  <Text style={[styles.summaryLabel, { color: colors.info }]}>Checked</Text>
                </View>
                <View style={[styles.summaryBox, { backgroundColor: colors.successSoft }]}>
                  <Text style={[styles.summaryValue, { color: colors.success }]}>
                    {summaryStats.allotted}
                  </Text>
                  <Text style={[styles.summaryLabel, { color: colors.success }]}>Allotted</Text>
                </View>
                <View style={[styles.summaryBox, { backgroundColor: colors.dangerSoft }]}>
                  <Text style={[styles.summaryValue, { color: colors.danger }]}>
                    {summaryStats.notAllotted}
                  </Text>
                  <Text style={[styles.summaryLabel, { color: colors.danger }]}>Not Allotted</Text>
                </View>
              </View>
            </View>

            {/* Settings Entry */}
            <Pressable
              onPress={() => router.push('/settings')}
              style={({ pressed }) => [
                styles.prefsCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.settingsIconBox,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons name="settings-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Settings
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Notifications, display options, backup & privacy
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            {/* Preferences & Data */}
            <View
              style={[
                styles.prefsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.prefsTitle, { color: colors.text }]}>
                Preferences & Data
              </Text>

              <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.settingLabel, { color: colors.text }]}>
                    Watchlist only
                  </Text>
                  <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                    Filter the IPO tab to watched issues
                  </Text>
                </View>
                <Switch
                  value={watchOnly}
                  onValueChange={setWatchOnly}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>

              <Pressable
                onPress={() => router.push('/modal')}
                style={[styles.settingAction, { borderBottomColor: colors.border }]}
              >
                <Ionicons name="information-circle-outline" size={20} color={colors.info} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.settingLabel, { color: colors.text }]}>
                    About & Privacy
                  </Text>
                  <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                    How IPO Bar handles profiles and Upstox data
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>

              <Pressable onPress={confirmClear} style={styles.settingActionLast}>
                <Ionicons name="log-out-outline" size={21} color={colors.danger} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.settingLabel, { color: colors.danger }]}>
                    Log Out
                  </Text>
                  <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                    Sign out and clear local session on this device
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.danger} />
              </Pressable>
            </View>
          </View>
        }
      />

      <ProfileFormModal
        visible={modalVisible}
        editingProfile={editing}
        onClose={() => {
          setModalVisible(false);
          setEditing(null);
        }}
        onSave={(formData) => {
          if (editing) {
            updateProfile(editing.id, formData);
          } else {
            addProfile(formData);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: {
    padding: Spacing.lg,
    paddingBottom: 96,
  },
  headerBlock: {
    gap: Spacing.lg,
    marginBottom: Spacing.md,
  },
  securityCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  securityTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  securityDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
  },
  fullName: {
    fontSize: 12,
    marginTop: 2,
  },
  iconActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  credentialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  credLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  credValue: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  smallBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: Radii.sm,
  },
  copyBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  extrasRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  extraChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    borderWidth: 1,
    maxWidth: '100%',
  },
  extraChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  brokerNote: {
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  statsText: {
    fontSize: 12,
    fontWeight: '500',
  },
  setActiveText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: Spacing.sm,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: Radii.pill,
  },
  footerBlock: {
    marginTop: Spacing.lg,
    gap: Spacing.md,
  },
  prefsCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  prefsTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  summaryBox: {
    flex: 1,
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  summaryLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
  },
  settingAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  settingActionLast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.sm,
  },
  settingLabel: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  settingSub: {
    fontSize: 12,
    marginTop: 1,
  },
  settingsIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
