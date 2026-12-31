import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/src/components/Badge';
import { CompanyLogo } from '@/src/components/CompanyLogo';
import { ProfileFormModal } from '@/src/components/ProfileFormModal';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { getRegistrar, REGISTRARS } from '@/src/data/registrars';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { AllotmentResultStatus, ApplicantProfile } from '@/src/types';
import { openOfficialPortal } from '@/src/utils/browser';
import {
  formatRelativeAllotment,
  getIpoStatusMeta,
  getResultStatusMeta,
  maskPan,
} from '@/src/utils/validators';

const STATUS_OPTIONS: {
  id: AllotmentResultStatus;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: 'allotted',
    label: 'Allotted',
    shortLabel: 'Allotted',
    subtitle: 'Shares allotted to this PAN',
    icon: 'checkmark-circle',
  },
  {
    id: 'not_allotted',
    label: 'Not Allotted',
    shortLabel: 'Not Allotted',
    subtitle: 'No shares allotted for this IPO',
    icon: 'close-circle',
  },
  {
    id: 'rejected',
    label: 'Application Rejected',
    shortLabel: 'Application Rejected',
    subtitle: 'This application was rejected',
    icon: 'warning',
  },
  {
    id: 'not_applied',
    label: 'Not Applied',
    shortLabel: 'Not Applied',
    subtitle: 'No application submitted for this IPO',
    icon: 'remove-circle',
  },
];

export default function AllotmentScreen() {
  const { colors } = useAppTheme();
  const {
    ipos,
    liveFeed,
    profiles,
    activeProfile,
    setActiveProfileId,
    copyToClipboard,
    addProfile,
    updateProfile,
    deleteProfile,
    getResult,
    setResult,
    getProfileStats,
    showToast,
  } = useApp();

  const { ipoId, section } = useLocalSearchParams<{ ipoId?: string; section?: string }>();
  const sectionTab = section === 'pans' ? 'pans' : 'check';

  const [selectedIpoId, setSelectedIpoId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ApplicantProfile | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [editingStatusIds, setEditingStatusIds] = useState<Record<string, boolean>>({});

  const declaredIpos = useMemo(
    () => ipos.filter((i) => i.status === 'declared'),
    [ipos]
  );

  const selectedIpo = useMemo(() => {
    const targetId = selectedIpoId || ipoId;
    if (targetId) {
      const match = ipos.find((i) => i.id === targetId);
      if (match) return match;
    }
    return declaredIpos[0] ?? ipos[0] ?? null;
  }, [declaredIpos, ipoId, ipos, selectedIpoId]);

  const choices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ipos.filter(
      (i) =>
        !q ||
        i.companyName.toLowerCase().includes(q) ||
        (i.symbol?.toLowerCase().includes(q) ?? false)
    );
  }, [ipos, search]);

  const selectedRegistrar = selectedIpo ? getRegistrar(selectedIpo.registrarId) : null;
  const selectedStatusMeta = selectedIpo ? getIpoStatusMeta(selectedIpo.status) : null;

  const handleOpen = async (url: string, name: string) => {
    const ok = await openOfficialPortal(url);
    if (!ok) {
      showToast(`Unable to open ${name}`, 'danger');
    }
  };

  const confirmDeleteProfile = (profile: ApplicantProfile) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Remove "${profile.label}" and its allotment logs?`)) {
        deleteProfile(profile.id);
      }
      return;
    }
    Alert.alert(
      `Remove "${profile.label}"?`,
      'This deletes the saved PAN profile and its allotment logs from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => deleteProfile(profile.id) },
      ]
    );
  };

  const getOptionColors = (status: AllotmentResultStatus) => {
    switch (status) {
      case 'allotted':
        return {
          bg: colors.successSoft,
          fg: colors.success,
          border: colors.success,
        };
      case 'not_allotted':
        return {
          bg: colors.dangerSoft,
          fg: colors.danger,
          border: colors.danger,
        };
      case 'rejected':
        return {
          bg: colors.warningSoft,
          fg: colors.warning,
          border: colors.warning,
        };
      case 'not_applied':
      case 'pending':
      default:
        return {
          bg: colors.surfaceSubtle,
          fg: colors.textSecondary,
          border: colors.borderStrong,
        };
    }
  };

  const getCardBorderColor = (status: AllotmentResultStatus | undefined) => {
    if (status === 'allotted') return colors.success;
    if (status === 'not_allotted') return colors.danger;
    if (status === 'rejected') return colors.warning;
    return colors.border;
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Top 2-Section Switcher: Allotment Check | Saved PANs */}
      <View
        style={[
          styles.sectionTabsBar,
          { backgroundColor: colors.tabBar, borderBottomColor: colors.border },
        ]}
      >
        <Pressable
          onPress={() => router.setParams({ section: 'check' })}
          style={styles.sectionTabBtn}
        >
          <Text
            style={[
              styles.sectionTabLabel,
              {
                color:
                  sectionTab === 'check' ? colors.primary : colors.textSecondary,
              },
            ]}
          >
            Allotment Check
          </Text>
          <View
            style={[
              styles.sectionTabIndicator,
              {
                backgroundColor:
                  sectionTab === 'check' ? colors.primary : 'transparent',
              },
            ]}
          />
        </Pressable>

        <Pressable
          onPress={() => router.setParams({ section: 'pans' })}
          style={styles.sectionTabBtn}
        >
          <View style={styles.sectionTabLabelRow}>
            <Text
              style={[
                styles.sectionTabLabel,
                {
                  color:
                    sectionTab === 'pans' ? colors.primary : colors.textSecondary,
                },
              ]}
            >
              Saved PANs
            </Text>
            {profiles.length > 0 ? (
              <View
                style={[
                  styles.sectionTabBadge,
                  {
                    backgroundColor:
                      sectionTab === 'pans'
                        ? colors.primarySoft
                        : colors.surfaceSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sectionTabBadgeText,
                    {
                      color:
                        sectionTab === 'pans' ? colors.primary : colors.textMuted,
                    },
                  ]}
                >
                  {profiles.length}
                </Text>
              </View>
            ) : null}
          </View>
          <View
            style={[
              styles.sectionTabIndicator,
              {
                backgroundColor:
                  sectionTab === 'pans' ? colors.primary : 'transparent',
              },
            ]}
          />
        </Pressable>
      </View>

      {sectionTab === 'check' ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.screen}
          contentContainerStyle={styles.content}
        >
          {/* Top IPO Selector Dropdown */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.dropdownLabel, { color: colors.textSecondary }]}>
                SELECT IPO TO CHECK ALLOTMENT
              </Text>
              {selectedStatusMeta ? (
                <Badge
                  label={selectedStatusMeta.shortLabel}
                  tone={selectedStatusMeta.tone}
                  dot
                />
              ) : null}
            </View>

            <Pressable
              onPress={() => {
                setSearch('');
                setDropdownOpen(true);
              }}
              disabled={ipos.length === 0}
              style={({ pressed }) => [
                styles.dropdownBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: dropdownOpen ? colors.primary : colors.borderStrong,
                  opacity: pressed ? 0.92 : 1,
                },
              ]}
            >
              {selectedIpo ? (
                <CompanyLogo
                  id={selectedIpo.id}
                  name={selectedIpo.companyName}
                  logoUrl={selectedIpo.logoUrl}
                  size={38}
                  radius={10}
                  borderColor={colors.border}
                />
              ) : null}
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[styles.dropdownValue, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {selectedIpo
                    ? selectedIpo.companyName
                    : liveFeed.loading
                    ? 'Loading IPOs…'
                    : 'No IPOs available'}
                </Text>
                {selectedIpo && selectedRegistrar ? (
                  <Text
                    style={[styles.dropdownSub, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {selectedIpo.category} • {selectedRegistrar.shortName} •{' '}
                    {formatRelativeAllotment(selectedIpo.allotmentDate, selectedIpo.status)}
                  </Text>
                ) : null}
              </View>
              <Ionicons
                name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={colors.primary}
              />
            </Pressable>
          </View>

          {/* Saved PAN Allotment Status Cards for the selected IPO */}
          <View style={styles.panHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              PAN Allotment Status ({profiles.length})
            </Text>
            <Pressable
              onPress={() => {
                setEditingProfile(null);
                setProfileModalOpen(true);
              }}
              style={[styles.addPanBtn, { backgroundColor: colors.primarySoft }]}
            >
              <Ionicons name="add" size={15} color={colors.primary} />
              <Text style={[styles.addPanBtnText, { color: colors.primary }]}>
                Add PAN
              </Text>
            </Pressable>
          </View>

          {!selectedIpo ? (
            <View
              style={[
                styles.emptyPanCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                No IPO selected
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Add an IPO from the IPO tab to check allotment status.
              </Text>
            </View>
          ) : profiles.length === 0 ? (
            <View
              style={[
                styles.emptyPanCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="card-outline" size={34} color={colors.textMuted} />
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                No saved PAN cards yet
              </Text>
              <Text
                style={[
                  styles.emptyText,
                  { color: colors.textMuted, textAlign: 'center' },
                ]}
              >
                Add your name and PAN card to check & mark allotment status for{' '}
                {selectedIpo.companyName}.
              </Text>
              <Pressable
                onPress={() => {
                  setEditingProfile(null);
                  setProfileModalOpen(true);
                }}
                style={[
                  styles.addPanBtn,
                  {
                    backgroundColor: colors.primary,
                    paddingHorizontal: 18,
                    marginTop: 4,
                  },
                ]}
              >
                <Ionicons name="person-add" size={15} color={colors.primaryText} />
                <Text style={[styles.addPanBtnText, { color: colors.primaryText }]}>
                  Add First PAN
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: Spacing.md }}>
              {profiles.map((profile) => {
                const res = getResult(selectedIpo.id, profile.id);
                const status = res?.status ?? 'pending';
                const statusMeta = getResultStatusMeta(status);
                const isRevealed = Boolean(revealedIds[profile.id]);
                const isEditing = Boolean(editingStatusIds[profile.id]);
                const borderColor = getCardBorderColor(status);
                const chosenOption = STATUS_OPTIONS.find((o) => o.id === status);
                const statusTone = getOptionColors(status);
                const displaySubtitle =
                  status === 'allotted' && res?.sharesAllotted
                    ? `${res.sharesAllotted} ${res.sharesAllotted === 1 ? 'share' : 'shares'} allotted to this PAN`
                    : chosenOption?.subtitle ?? 'No status recorded yet';
                const displayIcon: keyof typeof Ionicons.glyphMap =
                  chosenOption?.icon ?? 'time-outline';

                return (
                  <View
                    key={profile.id}
                    style={[
                      styles.panStatusBox,
                      {
                        backgroundColor: colors.surface,
                        borderColor,
                        borderWidth:
                          status === 'pending' || status === 'not_applied' ? 1 : 1.5,
                      },
                    ]}
                  >
                    {/* Top: Applicant Name + Masked PAN + Copy Button */}
                    <View style={styles.panBoxTop}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={[styles.panBoxName, { color: colors.text }]}>
                          {profile.fullName || profile.label}
                        </Text>
                        <View style={styles.panInlineRow}>
                          <Text
                            style={[styles.panBoxNumber, { color: colors.textSecondary }]}
                          >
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
                            accessibilityLabel={isRevealed ? 'Hide PAN' : 'Show PAN'}
                          >
                            <Ionicons
                              name={isRevealed ? 'eye-off-outline' : 'eye-outline'}
                              size={16}
                              color={colors.textMuted}
                            />
                          </Pressable>
                        </View>
                      </View>

                      <Pressable
                        onPress={() =>
                          copyToClipboard(profile.pan, `${profile.label} PAN`)
                        }
                        style={[
                          styles.copySmallBtn,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Ionicons
                          name="copy-outline"
                          size={13}
                          color={colors.primaryText}
                        />
                        <Text
                          style={[
                            styles.copySmallBtnText,
                            { color: colors.primaryText },
                          ]}
                        >
                          Copy PAN
                        </Text>
                      </Pressable>
                    </View>

                    {/* Bottom: single clear allotment status box (expands picker on tap) */}
                    {!isEditing ? (
                      <View
                        style={[
                          styles.singleStatusFooter,
                          { borderTopColor: colors.border },
                        ]}
                      >
                        <View
                          style={[
                            styles.singleStatusBar,
                            {
                              backgroundColor: statusTone.bg,
                              borderColor:
                                status === 'pending' ? colors.border : statusTone.border,
                            },
                          ]}
                        >
                          <View style={styles.singleStatusLeft}>
                            <View
                              style={[
                                styles.statusIconCircle,
                                { backgroundColor: colors.surface },
                              ]}
                            >
                              <Ionicons
                                name={displayIcon}
                                size={18}
                                color={statusTone.fg}
                              />
                            </View>
                            <View style={{ flex: 1, gap: 1 }}>
                              <Text
                                style={[
                                  styles.singleStatusLabel,
                                  { color: colors.textMuted },
                                ]}
                              >
                                ALLOTMENT STATUS
                              </Text>
                              <Text
                                style={[
                                  styles.singleStatusText,
                                  { color: statusTone.fg },
                                ]}
                                numberOfLines={1}
                              >
                                {statusMeta.label}
                              </Text>
                              <Text
                                style={[
                                  styles.singleStatusSub,
                                  { color: colors.textSecondary },
                                ]}
                                numberOfLines={1}
                              >
                                {displaySubtitle}
                              </Text>
                            </View>
                          </View>

                          <Pressable
                            onPress={() =>
                              setEditingStatusIds((prev) => ({
                                ...prev,
                                [profile.id]: true,
                              }))
                            }
                            hitSlop={8}
                            style={[
                              styles.changeStatusBtn,
                              {
                                backgroundColor: colors.surface,
                                borderColor: colors.borderStrong,
                              },
                            ]}
                          >
                            <Ionicons
                              name="create-outline"
                              size={13}
                              color={colors.text}
                            />
                            <Text
                              style={[
                                styles.changeStatusText,
                                { color: colors.text },
                              ]}
                            >
                              {status === 'pending' ? 'Set Status' : 'Change'}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.statusFooter,
                          { borderTopColor: colors.border },
                        ]}
                      >
                        <Text
                          style={[
                            styles.pickerHeading,
                            { color: colors.textMuted },
                          ]}
                        >
                          Select allotment status
                        </Text>
                        <View style={styles.pickerGrid}>
                          {STATUS_OPTIONS.map((opt) => {
                            const active = status === opt.id;
                            const tone = getOptionColors(opt.id);
                            return (
                              <Pressable
                                key={opt.id}
                                onPress={() => {
                                  setResult(selectedIpo.id, profile.id, opt.id);
                                  setEditingStatusIds((prev) => ({
                                    ...prev,
                                    [profile.id]: false,
                                  }));
                                }}
                                style={[
                                  styles.statusOptionBtn,
                                  {
                                    backgroundColor: tone.bg,
                                    borderColor: active ? tone.border : colors.border,
                                    borderWidth: active ? 1.5 : 1,
                                  },
                                ]}
                              >
                                <Ionicons name={opt.icon} size={15} color={tone.fg} />
                                <Text
                                  style={[styles.statusOptionText, { color: tone.fg }]}
                                  numberOfLines={1}
                                >
                                  {opt.shortLabel}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <Pressable
                          onPress={() =>
                            setEditingStatusIds((prev) => ({
                              ...prev,
                              [profile.id]: false,
                            }))
                          }
                          style={styles.cancelPickerBtn}
                        >
                          <Text
                            style={[
                              styles.cancelPickerText,
                              { color: colors.textMuted },
                            ]}
                          >
                            Cancel
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
          <View style={styles.panHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Saved PANs ({profiles.length})
            </Text>
            <Pressable
              onPress={() => {
                setEditingProfile(null);
                setProfileModalOpen(true);
              }}
              style={[styles.addPanBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="add" size={16} color={colors.primaryText} />
              <Text style={[styles.addPanBtnText, { color: colors.primaryText }]}>
                Add PAN
              </Text>
            </Pressable>
          </View>

          {profiles.length === 0 ? (
            <View
              style={[
                styles.emptyPanCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="people-outline" size={34} color={colors.textMuted} />
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                No PAN profiles saved
              </Text>
              <Text
                style={[
                  styles.emptyText,
                  { color: colors.textMuted, textAlign: 'center' },
                ]}
              >
                Add yourself and family members once for 1-tap PAN copying during allotment checks.
              </Text>
              <Pressable
                onPress={() => {
                  setEditingProfile(null);
                  setProfileModalOpen(true);
                }}
                style={[
                  styles.addPanBtn,
                  {
                    backgroundColor: colors.primary,
                    paddingHorizontal: 18,
                    marginTop: 4,
                  },
                ]}
              >
                <Ionicons name="person-add" size={15} color={colors.primaryText} />
                <Text style={[styles.addPanBtnText, { color: colors.primaryText }]}>
                  Add First PAN
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: Spacing.md }}>
              {profiles.map((p) => {
                const isRevealed = Boolean(revealedIds[p.id]);
                const isActive = activeProfile?.id === p.id;
                const stats = getProfileStats(p.id);
                return (
                  <View
                    key={p.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isActive ? colors.primary : colors.border,
                        borderWidth: isActive ? 1.5 : 1,
                      },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.watchMetaRow}>
                          <Text style={[styles.rowTitle, { color: colors.text }]}>
                            {p.fullName || p.label}
                          </Text>
                          {isActive ? <Badge label="Active" tone="primary" /> : null}
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <Pressable
                          onPress={() => {
                            setEditingProfile(p);
                            setProfileModalOpen(true);
                          }}
                          hitSlop={8}
                          style={[
                            styles.panIconBtn,
                            { backgroundColor: colors.surfaceSubtle },
                          ]}
                        >
                          <Ionicons
                            name="pencil"
                            size={14}
                            color={colors.textSecondary}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => confirmDeleteProfile(p)}
                          hitSlop={8}
                          style={[
                            styles.panIconBtn,
                            { backgroundColor: colors.dangerSoft },
                          ]}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={14}
                            color={colors.danger}
                          />
                        </Pressable>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.panValueRow,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.quickPan, { color: colors.text, flex: 1 }]}>
                        {isRevealed ? p.pan : maskPan(p.pan)}
                      </Text>
                      <Pressable
                        onPress={() =>
                          setRevealedIds((prev) => ({
                            ...prev,
                            [p.id]: !prev[p.id],
                          }))
                        }
                        hitSlop={8}
                        style={{ padding: 4 }}
                      >
                        <Ionicons
                          name={isRevealed ? 'eye-off-outline' : 'eye-outline'}
                          size={17}
                          color={colors.textSecondary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => copyToClipboard(p.pan, `${p.label} PAN`)}
                        style={[
                          styles.copySmallBtn,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Ionicons
                          name="copy-outline"
                          size={13}
                          color={colors.primaryText}
                        />
                        <Text
                          style={[
                            styles.copySmallBtnText,
                            { color: colors.primaryText },
                          ]}
                        >
                          Copy
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.rowBetween}>
                      <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                        {stats.checked > 0
                          ? `${stats.allotted} allotted • ${stats.checked} checked`
                          : 'No results logged yet'}
                      </Text>
                      {!isActive ? (
                        <Pressable onPress={() => setActiveProfileId(p.id)}>
                          <Text style={[styles.setActiveLink, { color: colors.primary }]}>
                            Set Active
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* IPO Dropdown Picker Modal with Search */}
      <Modal
        visible={dropdownOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDropdownOpen(false)}
        >
          <Pressable
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Choose IPO
              </Text>
              <Pressable onPress={() => setDropdownOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View
              style={[
                styles.modalSearchWrap,
                { borderBottomColor: colors.border },
              ]}
            >
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search IPO name or symbol..."
                placeholderTextColor={colors.textMuted}
                style={[styles.modalSearchInput, { color: colors.text }]}
                autoCorrect={false}
              />
            </View>

            <ScrollView contentContainerStyle={styles.modalList}>
              {choices.map((ipo, idx) => {
                const isSelected = selectedIpo?.id === ipo.id;
                const reg = getRegistrar(ipo.registrarId);
                const meta = getIpoStatusMeta(ipo.status);
                const isLast = idx === choices.length - 1;
                return (
                  <Pressable
                    key={ipo.id}
                    onPress={() => {
                      setSelectedIpoId(ipo.id);
                      setDropdownOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.modalRow,
                      !isLast && {
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                      },
                      isSelected && { backgroundColor: colors.primarySoft },
                      pressed && { backgroundColor: colors.surfaceElevated },
                    ]}
                  >
                    <CompanyLogo
                      id={ipo.id}
                      name={ipo.companyName}
                      logoUrl={ipo.logoUrl}
                      size={36}
                      radius={10}
                      borderColor={colors.border}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text
                        style={[
                          styles.modalRowTitle,
                          { color: isSelected ? colors.primary : colors.text },
                        ]}
                        numberOfLines={1}
                      >
                        {ipo.companyName}
                      </Text>
                      <View style={styles.watchMetaRow}>
                        <Badge label={meta.shortLabel} tone={meta.tone} />
                        <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                          {ipo.category} • {reg.shortName}
                        </Text>
                      </View>
                    </View>
                    {isSelected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <ProfileFormModal
        visible={profileModalOpen}
        editingProfile={editingProfile}
        onClose={() => {
          setProfileModalOpen(false);
          setEditingProfile(null);
        }}
        onSave={(formData) => {
          if (editingProfile) {
            updateProfile(editingProfile.id, formData);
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
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: 96,
  },
  sectionTabsBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: Spacing.md,
  },
  sectionTabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 12,
  },
  sectionTabLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTabLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    paddingBottom: 10,
  },
  sectionTabBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: Radii.pill,
    marginBottom: 10,
  },
  sectionTabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectionTabIndicator: {
    height: 3,
    width: '72%',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  dropdownLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  dropdownValue: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  dropdownSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  dropdownActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: 2,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: Radii.md,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  bseIconBtn: {
    width: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  addPanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  addPanBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  panStatusBox: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  panBoxTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    padding: Spacing.lg,
  },
  panBoxName: {
    fontSize: 16,
    fontWeight: '700',
  },
  panInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  panBoxNumber: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
  panBoxTopRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  copySmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  copySmallBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  statusFooter: {
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  pickerHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    paddingHorizontal: 2,
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusOptionBtn: {
    flexGrow: 1,
    minWidth: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: Radii.sm,
  },
  statusOptionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cancelPickerBtn: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  cancelPickerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  singleStatusFooter: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  singleStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  singleStatusLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  singleStatusLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  singleStatusText: {
    fontSize: 15,
    fontWeight: '800',
  },
  singleStatusSub: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  changeStatusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  changeStatusText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  quickPan: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
  emptyPanCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  panIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  watchMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  setActiveLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalSheet: {
    maxHeight: '76%',
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  modalList: {
    paddingVertical: 4,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 13,
  },
  modalRowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
