import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { ApplicantProfile, DematType } from '@/src/types';
import { isValidPan, normalizePan } from '@/src/utils/validators';

interface ProfileFormModalProps {
  visible: boolean;
  editingProfile?: ApplicantProfile | null;
  onClose: () => void;
  onSave: (data: Omit<ApplicantProfile, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

const DEMAT_OPTIONS: DematType[] = ['CDSL', 'NSDL', 'Not Set'];

export function ProfileFormModal(props: ProfileFormModalProps) {
  return props.visible ? <Form {...props} /> : null;
}

function Form({
  visible,
  editingProfile,
  onClose,
  onSave,
}: ProfileFormModalProps) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState(editingProfile?.fullName || editingProfile?.label || '');
  const [pan, setPan] = useState(editingProfile?.pan ?? '');
  const [dematType, setDematType] = useState<DematType>(editingProfile?.dematType ?? 'CDSL');
  const [dpClientId, setDpClientId] = useState(editingProfile?.dpClientId ?? '');
  const [error, setError] = useState<string | null>(null);
  const handleSubmit = () => {
    const cleanName = fullName.trim();
    const cleanPan = normalizePan(pan);
    if (!cleanName) {
      setError('Please enter the name as per PAN card.');
      return;
    }
    if (!isValidPan(cleanPan)) {
      setError('Enter a valid 10-character PAN (format: ABCDE1234F).');
      return;
    }
    const account = dpClientId.trim().toUpperCase();
    if (account && ((dematType === 'CDSL' && !/^\d{16}$/.test(account)) ||
      (dematType === 'NSDL' && !/^IN\d{14}$/.test(account)))) {
      setError(dematType === 'CDSL' ? 'Enter the 16-digit Demat ID.' : 'Enter IN followed by 14 digits.');
      return;
    }
    onSave({
      label: cleanName,
      fullName: cleanName,
      pan: cleanPan,
      dematType,
      dpClientId: account || undefined,
      applicationNumber: editingProfile?.applicationNumber,
      brokerNote: editingProfile?.brokerNote,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View
        style={[
          styles.outerFrame,
          {
            backgroundColor:
              Platform.OS === 'web'
                ? isDark
                  ? '#0B0E11'
                  : '#E2E8F0'
                : colors.background,
          },
        ]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.screen,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              paddingTop: insets.top,
            },
          ]}
        >
          {/* Full-screen Header */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: colors.tabBar,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.backBtn}
              accessibilityLabel="Close"
            >
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </Pressable>
            <Text style={[styles.title, { color: colors.text }]}>
              {editingProfile ? 'Edit PAN Profile' : 'Add PAN Profile'}
            </Text>
            <View style={{ width: 34 }} />
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.privacyNote,
                { backgroundColor: colors.infoSoft, borderColor: colors.border },
              ]}
            >
              <Ionicons name="shield-checkmark" size={18} color={colors.info} />
              <Text style={[styles.privacyText, { color: colors.info }]}>
                Stored locally on this device only. Never uploaded to any server.
              </Text>
            </View>

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </View>
            ) : null}

            <View
              style={[
                styles.formCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {/* Box 1: Name as per PAN Card */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Name as per PAN Card *
                </Text>
                <TextInput
                  value={fullName}
                  onChangeText={(t) => {
                    setFullName(t);
                    if (error) setError(null);
                  }}
                  placeholder="Enter name as per PAN card"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>

              {/* Box 2: PAN Card Number */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  PAN Card Number *
                </Text>
                <TextInput
                  value={pan}
                  onChangeText={(t) => {
                    setPan(normalizePan(t));
                    if (error) setError(null);
                  }}
                  placeholder="ABCDE1234F"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={10}
                  style={[
                    styles.input,
                    styles.panInput,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
                {pan.length > 0 ? (
                  <Text
                    style={[
                      styles.helper,
                      { color: isValidPan(pan) ? colors.success : colors.textMuted },
                    ]}
                  >
                    {isValidPan(pan)
                      ? 'Valid PAN format'
                      : `${pan.length}/10 characters (5 letters, 4 digits, 1 letter)`}
                  </Text>
                ) : null}
              </View>

              {/* Box 3: Demat Type */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Demat Type</Text>
                <View style={styles.chipRow}>
                  {DEMAT_OPTIONS.map((option) => {
                    const selected = dematType === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => {
                          setDematType(option);
                          if (error) setError(null);
                        }}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: selected
                              ? colors.primary
                              : colors.surfaceSubtle,
                            borderColor: selected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: selected ? colors.primaryText : colors.textSecondary },
                          ]}
                        >
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Box 4: Full Demat ID */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Full Demat ID (optional)
                </Text>
                <TextInput
                  value={dpClientId}
                  onChangeText={(t) => {
                    setDpClientId(t);
                    if (error) setError(null);
                  }}
                  placeholder={dematType === 'NSDL' ? 'IN300XXX12345678' : '12081600XXXXXXXX'}
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
            </View>
          </ScrollView>

          <View
            style={[
              styles.footer,
              {
                backgroundColor: colors.tabBar,
                borderTopColor: colors.border,
                paddingBottom: Math.max(insets.bottom, Spacing.lg),
              },
            ]}
          >
            <Pressable
              onPress={handleSubmit}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                {editingProfile ? 'Save Changes' : 'Save PAN Card'}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  outerFrame: {
    flex: 1,
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
  },
  screen: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 460 : undefined,
    borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
    borderRightWidth: Platform.OS === 'web' ? 1 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  form: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  formCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  privacyText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15.5,
  },
  panInput: {
    letterSpacing: 1.4,
    fontWeight: '700',
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  helper: {
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
