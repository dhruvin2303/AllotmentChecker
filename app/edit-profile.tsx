import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { updateUserOnServer } from '@/src/services/usersApi';
import { Radii, Spacing } from '@/src/theme/tokens';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EditProfileScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const {
    displayName,
    greetingName,
    setDisplayName,
    phoneNumber,
    setPhoneNumber,
    email,
    setEmail,
    showToast,
  } = useApp();

  const [nameDraft, setNameDraft] = useState(greetingName || displayName || '');
  const [phoneDraft, setPhoneDraft] = useState(phoneNumber || '');
  const [emailDraft, setEmailDraft] = useState(email || '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(greetingName || displayName || '');
    setPhoneDraft(phoneNumber || '');
    setEmailDraft(email || '');
  }, [displayName, email, greetingName, phoneNumber]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/profiles');
    }
  };

  const handleSave = () => {
    const cleanName = nameDraft.trim();
    const cleanPhone = phoneDraft.replace(/[^0-9+\s-]/g, '').trim();
    const cleanEmail = emailDraft.trim().toLowerCase();

    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (cleanEmail && !EMAIL_PATTERN.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError(null);
    setDisplayName(cleanName);
    setPhoneNumber(cleanPhone);
    setEmail(cleanEmail);
    showToast('Profile updated', 'success');

    const digits = cleanPhone.replace(/\D/g, '');
    if (cleanName.length >= 2 && (digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))) {
      updateUserOnServer({ name: cleanName, phone: cleanPhone }).catch(() => {
        showToast('Saved locally; could not sync profile to server.', 'warning');
      });
    }
    handleBack();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Top header with left back button */}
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
          onPress={handleBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: colors.surfaceSubtle,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Edit Profile
        </Text>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, Spacing.xl) + Spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Edit Profile
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Name</Text>
            <TextInput
              value={nameDraft}
              onChangeText={(text) => {
                setNameDraft(text);
                if (error) setError(null);
              }}
              placeholder="Enter your name"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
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
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Phone Number
            </Text>
            <TextInput
              value={phoneDraft}
              onChangeText={(text) => {
                setPhoneDraft(text);
                if (error) setError(null);
              }}
              placeholder="+91 98765 43210"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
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
            <Text style={[styles.label, { color: colors.textSecondary }]}>Email</Text>
            <TextInput
              value={emailDraft}
              onChangeText={(text) => {
                setEmailDraft(text);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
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

          {error ? (
            <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={handleBack}
              style={[
                styles.cancelBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.saveText, { color: colors.primaryText }]}>
                Save
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    height: 56,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 38,
  },
  content: {
    padding: Spacing.lg,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1.4,
    paddingVertical: 12,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
