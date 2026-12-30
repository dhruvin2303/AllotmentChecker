import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { readAllotmentField } from '@/src/utils/allotment';
import { getResultStatusMeta, maskPan } from '@/src/utils/validators';
import type { IpoItem } from '@/src/types';

export function PersonalAllotment({ ipo }: { ipo?: IpoItem }) {
  const { colors } = useAppTheme();
  const { activeProfile, getResult, setResult } = useApp();
  const [field, setField] = useState('');
  const outcome = readAllotmentField(field);
  const saved = ipo && activeProfile ? getResult(ipo.id, activeProfile.id) : undefined;
  const status = outcome.status;
  const shares = outcome.status === 'allotted' ? outcome.shares : undefined;
  const result = status === 'allotted'
    ? outcome.partial ? 'Yes, you received a partial allotment.' : shares ? `Yes, you were allotted ${shares} ${shares === 1 ? 'share' : 'shares'}.` : 'Yes, shares were allotted.'
    : status === 'not_allotted' ? 'No shares were allotted.'
    : status === 'rejected' ? 'Your application was rejected.'
    : 'Unconfirmed. Use the final allotment status or shares allotted field from IPO Orders.';
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 18, borderColor: colors.border,
      borderWidth: 1, padding: 16, gap: 10 }}>
      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>Did I get shares?</Text>
      <Text style={{ color: colors.textSecondary, lineHeight: 20 }}>
        Enter “Allotted”, “Partially-Allotted”, “No Allotment” or a final shares allotted line.
        Leave out PAN and account details. This check runs on your device.
      </Text>
      <TextInput
        accessibilityLabel="Final IPO order result"
        placeholder="Enter your final status"
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        autoCapitalize="none"
        value={field}
        maxLength={500}
        onChangeText={setField}
        style={{ color: colors.text, padding: 12, borderWidth: 1, borderColor: colors.borderStrong,
          backgroundColor: colors.surfaceElevated, borderRadius: 10 }}
      />
      {field.trim() ? (
        <>
          <Text accessibilityLiveRegion="polite" style={{ color: colors.text, fontWeight: '700', lineHeight: 21 }}>
            {result}
          </Text>
          <Text style={{ color: colors.textMuted }}>Based only on the text you entered.</Text>
          {ipo && activeProfile && status !== 'unknown' && (
            <Pressable onPress={() => {
              setResult(ipo.id, activeProfile.id, status, { sharesAllotted: shares, note: outcome.status === 'allotted' && outcome.partial ? 'Partial allotment' : undefined });
              setField('');
            }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>
                Save for {activeProfile.label} ({maskPan(activeProfile.pan)}) • {ipo.companyName}
              </Text>
            </Pressable>
          )}
          <Pressable onPress={() => setField('')}><Text style={{ color: colors.primary }}>Clear text</Text></Pressable>
        </>
      ) : null}
      {saved && saved.status !== 'pending' && (
        <Text style={{ color: colors.textSecondary }}>
          Saved by you for {activeProfile?.label} • {saved.note === 'Partial allotment' ? saved.note : getResultStatusMeta(saved.status).label}
          {saved.sharesAllotted ? ` • ${saved.sharesAllotted} shares` : ''}
        </Text>
      )}
    </View>
  );
}
