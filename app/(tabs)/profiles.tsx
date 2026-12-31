import React, { useMemo } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LoginScreen } from '@/src/components/LoginScreen';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';

export default function ProfilesScreen() {
  const { colors } = useAppTheme();
  const {
    displayName,
    greetingName,
    phoneNumber,
    email,
    results,
    watchOnly,
    setWatchOnly,
    isLoggedIn,
    logout,
  } = useApp();

  const summaryStats = useMemo(() => {
    const vals = Object.values(results);
    return {
      allotted: vals.filter((r) => r.status === 'allotted').length,
      notAllotted: vals.filter((r) => r.status === 'not_allotted').length,
      checked: vals.filter((r) => r.status !== 'pending').length,
    };
  }, [results]);

  const userName = (greetingName || displayName || 'Add your name').trim();
  const initials = (greetingName || displayName || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();

  const openEditProfile = () => {
    router.push('/edit-profile');
  };

  const confirmLogout = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Log out from your account on this device?')) {
        logout();
      }
      return;
    }
    Alert.alert(
      'Log Out?',
      'You will need to verify your phone number again to view your profile.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: () => logout() },
      ]
    );
  };

  if (!isLoggedIn) {
    return <LoginScreen />;
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* User Profile Card: Name, Phone Number & Email */}
      <View
        style={[
          styles.userCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.userRow}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {initials || 'U'}
            </Text>
          </View>

          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
              {userName}
            </Text>
            <View style={styles.phoneRow}>
              <Ionicons name="call-outline" size={14} color={colors.textMuted} />
              <Text
                style={[
                  styles.phoneText,
                  { color: phoneNumber ? colors.textSecondary : colors.textMuted },
                ]}
                numberOfLines={1}
              >
                {phoneNumber || 'Add phone number'}
              </Text>
            </View>
            {email ? (
              <View style={styles.phoneRow}>
                <Ionicons name="mail-outline" size={14} color={colors.textMuted} />
                <Text
                  style={[styles.phoneText, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {email}
                </Text>
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={openEditProfile}
            hitSlop={8}
            style={[styles.editBtn, { backgroundColor: colors.surfaceSubtle }]}
            accessibilityLabel="Edit profile"
          >
            <Ionicons name="pencil" size={16} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      {/* Allotment Summary */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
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
          styles.settingsCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <View style={[styles.settingsIconBox, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="settings-outline" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Settings</Text>
          <Text style={[styles.settingSub, { color: colors.textMuted }]}>
            Theme, greeting name, notifications & privacy
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>

      {/* Preferences & Data */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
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
              How IPO Bar handles profiles and live data
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <Pressable onPress={confirmLogout} style={styles.settingActionLast}>
          <Ionicons name="log-out-outline" size={21} color={colors.danger} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingLabel, { color: colors.danger }]}>Log Out</Text>
            <Text style={[styles.settingSub, { color: colors.textMuted }]}>
              Sign out from your account on this device
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.danger} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: 96,
  },
  userCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 19,
    fontWeight: '800',
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  phoneText: {
    fontSize: 14,
    fontWeight: '600',
  },
  editBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardTitle: {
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
  settingsCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  settingsIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
});
