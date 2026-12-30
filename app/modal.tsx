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
        title="100% Local & Private"
        body="All saved PAN numbers, DP/Client IDs, application numbers, and allotment logs stay exclusively on your device using AsyncStorage. No backend server receives or stores your personal data."
      />
      <InfoBlock
        icon="globe"
        title="Official Registrar Portals Only"
        body="Direct shortcuts open MUFG Intime (Link Intime), KFintech, Bigshare, Skyline, Cameo, Maashitla, Purva, and BSE India. We never scrape protected portals or bypass CAPTCHA verification."
      />
      <InfoBlock
        icon="notifications"
        title="Allotment-Day Reminders"
        body="Tap the bell icon on any IPO to watch it and schedule a local notification on its expected allotment date. Switching an IPO to Allotment Out also fires a local alert if you are watching it."
      />
      <InfoBlock
        icon="information-circle"
        title="Sample Data Disclosure"
        body="The starter IPO entries are sample records so you can explore the app immediately. You can hide them anytime in Profile → Preferences and add live IPOs with the Add IPO button."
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
