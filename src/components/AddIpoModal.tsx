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
import { ISSUER_REGISTRARS } from '@/src/data/registrars';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { IpoCategory, IpoItem, IpoStatus, RegistrarId } from '@/src/types';
import { isValidIsoDate, parseSafeHttpUrl } from '@/src/utils/validators';

interface AddIpoModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (input: Omit<IpoItem, 'id' | 'createdAt' | 'isCustom' | 'isSample'>) => void;
}

function defaultIsoDate(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function AddIpoModal({ visible, onClose, onAdd }: AddIpoModalProps) {
  const { colors } = useAppTheme();
  const [companyName, setCompanyName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [category, setCategory] = useState<IpoCategory>('Mainboard');
  const [registrarId, setRegistrarId] = useState<RegistrarId>('mufg_intime');
  const [status, setStatus] = useState<IpoStatus>('awaiting');
  const [priceBand, setPriceBand] = useState('');
  const [lotSize, setLotSize] = useState('');
  const [issueSize, setIssueSize] = useState('');
  const [allotmentDate, setAllotmentDate] = useState(defaultIsoDate(1));
  const [listingDate, setListingDate] = useState(defaultIsoDate(3));
  const [customRegistrarUrl, setCustomRegistrarUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCompanyName('');
    setSymbol('');
    setCategory('Mainboard');
    setRegistrarId('mufg_intime');
    setStatus('awaiting');
    setPriceBand('');
    setLotSize('');
    setIssueSize('');
    setAllotmentDate(defaultIsoDate(1));
    setListingDate(defaultIsoDate(3));
    setCustomRegistrarUrl('');
    setNotes('');
    setError(null);
  }, [visible]);

  const handleSave = () => {
    if (!companyName.trim()) {
      setError('Enter the IPO company name.');
      return;
    }
    if (!isValidIsoDate(allotmentDate)) {
      setError('Use YYYY-MM-DD format for Allotment Date.');
      return;
    }
    if (customRegistrarUrl.trim() && !parseSafeHttpUrl(customRegistrarUrl)) {
      setError('Direct registrar URL must start with https:// or http://');
      return;
    }
    const parsedLot = Number.parseInt(lotSize.trim(), 10);

    onAdd({
      companyName: companyName.trim(),
      symbol: symbol.trim().toUpperCase() || undefined,
      category,
      registrarId,
      status,
      priceBand: priceBand.trim() || 'TBA',
      lotSize: Number.isFinite(parsedLot) && parsedLot > 0 ? parsedLot : 1,
      issueSize: issueSize.trim() || 'TBA',
      openDate: defaultIsoDate(-3),
      closeDate: defaultIsoDate(-1),
      allotmentDate: allotmentDate.trim(),
      listingDate: isValidIsoDate(listingDate) ? listingDate.trim() : allotmentDate.trim(),
      customRegistrarUrl: customRegistrarUrl.trim() || undefined,
      notes: notes.trim() || undefined,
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
            <Text style={[styles.title, { color: colors.text }]}>Track New IPO</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Company Name *</Text>
              <TextInput
                value={companyName}
                onChangeText={(t) => {
                  setCompanyName(t);
                  if (error) setError(null);
                }}
                placeholder="e.g. Acme Solar Ltd"
                placeholderTextColor={colors.textMuted}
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

            <View style={styles.row}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
                <View style={styles.chipRow}>
                  {(['Mainboard', 'SME'] as IpoCategory[]).map((cat) => {
                    const active = category === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setCategory(cat)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? colors.primaryText : colors.textSecondary },
                          ]}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Allotment Status</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    { id: 'declared', label: 'Out Now' },
                    { id: 'awaiting', label: 'Awaiting' },
                    { id: 'upcoming', label: 'Upcoming' },
                  ] as const
                ).map((item) => {
                  const active = status === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setStatus(item.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Registrar</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {ISSUER_REGISTRARS.map((reg) => {
                    const active = registrarId === reg.id;
                    return (
                      <Pressable
                        key={reg.id}
                        onPress={() => setRegistrarId(reg.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? colors.primaryText : colors.textSecondary },
                          ]}
                        >
                          {reg.shortName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            <View style={styles.row}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Allotment Date *
                </Text>
                <TextInput
                  value={allotmentDate}
                  onChangeText={setAllotmentDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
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
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Listing Date</Text>
                <TextInput
                  value={listingDate}
                  onChangeText={setListingDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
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

            <View style={styles.row}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Price Band</Text>
                <TextInput
                  value={priceBand}
                  onChangeText={setPriceBand}
                  placeholder="₹240 – ₹252"
                  placeholderTextColor={colors.textMuted}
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
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Lot Size</Text>
                <TextInput
                  value={lotSize}
                  onChangeText={setLotSize}
                  placeholder="59"
                  keyboardType="number-pad"
                  placeholderTextColor={colors.textMuted}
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

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Direct Registrar Link (optional)
              </Text>
              <TextInput
                value={customRegistrarUrl}
                onChangeText={setCustomRegistrarUrl}
                placeholder="https://..."
                autoCapitalize="none"
                autoCorrect={false}
                placeholderTextColor={colors.textMuted}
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

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Notes (optional)</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="e.g. Applied 1 retail lot from Self & Mom"
                placeholderTextColor={colors.textMuted}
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
              onPress={handleSave}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>Add & Watch IPO</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  sheet: {
    maxHeight: '92%',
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
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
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
    fontSize: 14.5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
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
