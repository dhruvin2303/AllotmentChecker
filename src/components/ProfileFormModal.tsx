import React, { useEffect, useState } from 'react';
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

export function ProfileFormModal({
  visible,
  editingProfile,
  onClose,
  onSave,
}: ProfileFormModalProps) {
  const { colors } = useAppTheme();
  const [label, setLabel] = useState('');
  const [fullName, setFullName] = useState('');
  const [pan, setPan] = useState('');
  const [dematType, setDematType] = useState<DematType>('CDSL');
  const [dpClientId, setDpClientId] = useState('');
  const [applicationNumber, setApplicationNumber] = useState('');
  const [brokerNote, setBrokerNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (editingProfile) {
      setLabel(editingProfile.label);
      setFullName(editingProfile.fullName ?? '');
      setPan(editingProfile.pan);
      setDematType(editingProfile.dematType);
      setDpClientId(editingProfile.dpClientId ?? '');
      setApplicationNumber(editingProfile.applicationNumber ?? '');
      setBrokerNote(editingProfile.brokerNote ?? '');
    } else {
      setLabel('');
      setFullName('');
      setPan('');
      setDematType('CDSL');
      setDpClientId('');
      setApplicationNumber('');
      setBrokerNote('');
    }
    setError(null);
  }, [editingProfile, visible]);

  const handleSubmit = () => {
    const cleanLabel = label.trim();
    const cleanPan = normalizePan(pan);
    if (!cleanLabel) {
      setError('Please enter a profile label (for example: Self, Mom, Dad).');
      return;
    }
    if (!isValidPan(cleanPan)) {
      setError('Enter a valid 10-character PAN (format: ABCDE1234F).');
      return;
    }
    onSave({
      label: cleanLabel,
      fullName: fullName.trim() || undefined,
      pan: cleanPan,
      dematType,
      dpClientId: dpClientId.trim() || undefined,
      applicationNumber: applicationNumber.trim() || undefined,
      brokerNote: brokerNote.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.text }]}>
              {editingProfile ? 'Edit Profile' : 'Add Applicant Profile'}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.privacyNote,
                { backgroundColor: colors.infoSoft, borderColor: colors.border },
              ]}
            >
              <Ionicons name="shield-checkmark" size={16} color={colors.info} />
              <Text style={[styles.privacyText, { color: colors.info }]}>
                Stored locally on this device only. Never uploaded to any server.
              </Text>
            </View>

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </View>
            ) : null}

            <Field
              label="Profile Label *"
              placeholder="e.g. Self, Mom, Dad, HUF"
              value={label}
              onChangeText={(t) => {
                setLabel(t);
                if (error) setError(null);
              }}
            />

            <Field
              label="PAN Number *"
              placeholder="ABCDE1234F"
              value={pan}
              autoCapitalize="characters"
              maxLength={10}
              onChangeText={(t) => {
                setPan(normalizePan(t));
                if (error) setError(null);
              }}
              helper={
                pan.length > 0
                  ? isValidPan(pan)
                    ? 'Valid PAN format'
                    : `${pan.length}/10 characters (5 letters, 4 digits, 1 letter)`
                  : undefined
              }
              helperTone={isValidPan(pan) ? 'success' : 'muted'}
            />

            <Field
              label="Full Name (optional)"
              placeholder="As printed on PAN card"
              value={fullName}
              onChangeText={setFullName}
            />

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Demat Type</Text>
              <View style={styles.chipRow}>
                {DEMAT_OPTIONS.map((option) => {
                  const selected = dematType === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => setDematType(option)}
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

            <Field
              label="DP / Client ID / BO ID (optional)"
              placeholder={dematType === 'NSDL' ? 'IN300XXX12345678' : '12081600XXXXXXXX'}
              value={dpClientId}
              autoCapitalize="characters"
              onChangeText={setDpClientId}
            />

            <Field
              label="Default Application No (optional)"
              placeholder="Useful for repeated manual checks"
              value={applicationNumber}
              onChangeText={setApplicationNumber}
            />

            <Field
              label="Broker / UPI Note (optional)"
              placeholder="e.g. Zerodha • HDFC UPI"
              value={brokerNote}
              onChangeText={setBrokerNote}
            />
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Pressable
              onPress={onClose}
              style={[
                styles.secondaryBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                {editingProfile ? 'Save Changes' : 'Save Profile'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  helper?: string;
  helperTone?: 'success' | 'muted';
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  autoCapitalize = 'words',
  maxLength,
  helper,
  helperTone = 'muted',
}: FieldProps) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        maxLength={maxLength}
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
      />
      {helper ? (
        <Text
          style={[
            styles.helper,
            { color: helperTone === 'success' ? colors.success : colors.textMuted },
          ]}
        >
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  form: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  privacyText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radii.md,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  helper: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1.5,
    paddingVertical: 13,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
