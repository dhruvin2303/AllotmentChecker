import React, { useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/src/components/Badge';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendInstantAllotmentNotification,
} from '@/src/services/notifications';
import { Radii, Spacing } from '@/src/theme/tokens';

export default function SettingsScreen() {
  const { colors, themeMode, setThemeMode } = useAppTheme();
  const {
    profiles,
    customIpos,
    watchedIpoIds,
    watchOnly,
    setWatchOnly,
    greetingName,
    setDisplayName,
    notificationsEnabled,
    setNotificationsEnabled,
    copyToClipboard,
    exportBackupJson,
    resetAllData,
    showToast,
  } = useApp();

  const [permStatus, setPermStatus] = useState<
    'granted' | 'denied' | 'undetermined' | 'unsupported'
  >('undetermined');

  useEffect(() => {
    getNotificationPermissionStatus().then(setPermStatus);
  }, []);

  const handleEnableNotifications = async () => {
    if (Platform.OS === 'web') {
      showToast('Local reminders require iOS or Android', 'warning');
      return;
    }
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      showToast('Reminders disabled');
      return;
    }
    const granted = await requestNotificationPermission();
    setPermStatus(granted ? 'granted' : 'denied');
    setNotificationsEnabled(granted);
    showToast(
      granted ? 'Allotment reminders enabled' : 'Notification permission denied',
      granted ? 'success' : 'warning'
    );
  };

  const handleTestAlert = async () => {
    if (Platform.OS === 'web') {
      showToast('Notifications require iOS or Android', 'warning');
      return;
    }
    const sent = await sendInstantAllotmentNotification(
      'Allotment Declared (Test Alert)',
      'IPO Bar can deliver local reminders.'
    );
    if (sent) {
      setPermStatus('granted');
      showToast('Test notification sent!', 'success');
    } else {
      showToast('Enable notification permissions first', 'warning');
    }
  };

  const confirmExport = () => {
    const message = 'Copy all PANs, account details and results as plain text to the clipboard?';
    const copy = () => copyToClipboard(exportBackupJson(), 'Backup JSON');
    if (Platform.OS === 'web') {
      if (window.confirm(message)) copy();
    } else {
      Alert.alert('Sensitive backup', message, [
        { text: 'Cancel', style: 'cancel' }, { text: 'Copy', onPress: copy },
      ]);
    }
  };

  const confirmReset = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Clear all saved profiles, IPOs, watchlist and results?')) resetAllData();
      return;
    }
    Alert.alert(
      'Clear All Local Data?',
      'This deletes all saved PAN profiles, custom IPOs, watchlist alerts, and allotment logs.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear Everything', style: 'destructive', onPress: () => resetAllData() },
      ]
    );
  };

  const permBadge = {
    granted: { label: notificationsEnabled ? 'Enabled' : 'Off', tone: 'success' as const },
    denied: { label: 'Denied', tone: 'danger' as const },
    undetermined: { label: 'Not Enabled', tone: 'warning' as const },
    unsupported: { label: 'Mobile Only', tone: 'info' as const },
  }[permStatus];

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Appearance: Dark / Light Theme */}
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        Appearance
      </Text>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowIconOnly}>
          <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
            <Ionicons
              name={themeMode === 'dark' ? 'moon' : 'sunny'}
              size={18}
              color={colors.primary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>Theme</Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              {themeMode === 'dark' ? 'Dark mode active' : 'Light mode active'}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.themeToggleRow,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => setThemeMode('dark')}
            accessibilityRole="button"
            accessibilityState={{ selected: themeMode === 'dark' }}
            style={({ pressed }) => [
              styles.themeOption,
              themeMode === 'dark' && { backgroundColor: colors.primary },
              pressed && { opacity: 0.78 },
            ]}
          >
            <Ionicons
              name="moon-outline"
              size={16}
              color={themeMode === 'dark' ? colors.primaryText : colors.textSecondary}
            />
            <Text
              style={[
                styles.themeOptionText,
                {
                  color:
                    themeMode === 'dark' ? colors.primaryText : colors.textSecondary,
                },
              ]}
            >
              Dark
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setThemeMode('light')}
            accessibilityRole="button"
            accessibilityState={{ selected: themeMode === 'light' }}
            style={({ pressed }) => [
              styles.themeOption,
              themeMode === 'light' && { backgroundColor: colors.primary },
              pressed && { opacity: 0.78 },
            ]}
          >
            <Ionicons
              name="sunny-outline"
              size={16}
              color={themeMode === 'light' ? colors.primaryText : colors.textSecondary}
            />
            <Text
              style={[
                styles.themeOptionText,
                {
                  color:
                    themeMode === 'light' ? colors.primaryText : colors.textSecondary,
                },
              ]}
            >
              Light
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Notifications */}
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        Notifications
      </Text>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.row, { borderBottomColor: colors.background, borderBottomWidth: 2 }]}>
          <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="notifications-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              Allotment Alerts
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              Watched IPOs at 9 AM IST on the expected date
            </Text>
          </View>
          <Badge label={permBadge.label} tone={permBadge.tone} />
        </View>

        <View style={styles.btnRow}>
          <Pressable
            onPress={handleEnableNotifications}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
              {notificationsEnabled ? 'Disable Alerts' : 'Enable Alerts'}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleTestAlert}
            style={[
              styles.secondaryBtn,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>
              Test Alert
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Display Preferences */}
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        Preferences
      </Text>
      <View
        style={[
          styles.groupCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.groupRow,
            { borderBottomWidth: 2, borderBottomColor: colors.background },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="person-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              Greeting Name
            </Text>
            <TextInput
              value={greetingName}
              onChangeText={setDisplayName}
              placeholder="Enter your name"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.nameInput,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.groupRow}>
          <View style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle }]}>
            <Ionicons name="eye-off-outline" size={18} color={colors.textSecondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              Watchlist only
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              Filter the IPO tab to watched issues
            </Text>
          </View>
          <Switch
            value={watchOnly}
            onValueChange={setWatchOnly}
            trackColor={{ true: colors.primary, false: colors.borderStrong }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      {/* Data & Backup */}
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        Data & Backup
      </Text>
      <View
        style={[
          styles.groupCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Pressable
          onPress={confirmExport}
          style={({ pressed }) => [
            styles.groupRow,
            { borderBottomWidth: 2, borderBottomColor: colors.background },
            pressed && { backgroundColor: colors.surfaceElevated },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="download-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              Copy Local Backup (JSON)
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              {profiles.length} profiles • {customIpos.length} custom IPOs • {watchedIpoIds.length} watched
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={confirmReset}
          style={({ pressed }) => [
            styles.groupRow,
            pressed && { backgroundColor: colors.surfaceElevated },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.dangerSoft }]}>
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.danger }]}>
              Clear All Local Data
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              Erase saved PANs, watchlist, and logs
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* About */}
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        About
      </Text>
      <View
        style={[
          styles.groupCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Pressable
          onPress={() => router.push('/modal')}
          style={({ pressed }) => [
            styles.groupRow,
            { borderBottomWidth: 2, borderBottomColor: colors.background },
            pressed && { backgroundColor: colors.surfaceElevated },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.infoSoft }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.info} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              About & Privacy
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              How IPO Bar protects your PAN details
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <View style={styles.groupRow}>
          <View style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              App Version
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              IPO Bar v1.0.0
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.sm,
    paddingBottom: 40,
  },
  sectionLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    paddingHorizontal: 4,
    marginTop: Spacing.sm,
  },
  card: {
    borderRadius: 18,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  groupCard: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  btnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  primaryBtn: {
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: Radii.md,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  rowIconOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  themeToggleRow: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: Radii.sm,
  },
  themeOptionText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  nameInput: {
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    fontWeight: '600',
  },
});
