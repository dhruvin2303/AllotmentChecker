import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';

export default function AboutModalScreen() {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="shield-checkmark" size={32} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>IPO Bar</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Indian IPO Allotment Checker & Multi-Profile Tracker
        </Text>
      </View>

      <InfoBlock
        icon="lock-closed"
        title="Local profile storage"
        body="Profiles and results are stored locally in unencrypted AsyncStorage. Calendar requests omit your PAN. Clipboard copies and exported backups can expose sensitive details."
      />
      <InfoBlock
        icon="globe"
        title="Checking results"
        body="Angel One results are entered manually. Only the Upstox option sends an access token directly to Upstox to retrieve your IPO applications. The app keeps it in memory while the checker is open. Broker results are separate from your manual log."
      />
      <InfoBlock
        icon="notifications"
        title="Allotment-Day Reminders"
        body="Watch an IPO and enable alerts in Settings for a 9 AM IST reminder on the expected date. Reminders do not confirm publication."
      />
      <InfoBlock
        icon="information-circle"
        title="IPO calendar"
        body="Public Groww calendar data refreshes when you open the app and every 15 minutes while active. The timestamp shows retrieval time. Dates and subscription figures may change."
      />
    </ScrollView>
  );
}

function InfoBlock({
  icon,
  title,
  body,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.block,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[styles.blockTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.blockBody, { color: colors.textSecondary }]}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  hero: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  block: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  blockTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  blockBody: {
    fontSize: 13,
    lineHeight: 19,
  },
});
