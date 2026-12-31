import React, { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';

function formatIndianPhone(digits: string): string {
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5, 10)}`;
}

const TEMP_OTP = '2323';

export function LoginScreen() {
  const { colors } = useAppTheme();
  const { loginWithPhone, showToast, phoneNumber, greetingName } = useApp();

  const initialDigits = phoneNumber.replace(/\D/g, '').slice(-10);
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [userName, setUserName] = useState(greetingName);
  const [phoneDigits, setPhoneDigits] = useState(initialDigits);
  const [otpInput, setOtpInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState(TEMP_OTP);
  const [resendTimer, setResendTimer] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const cleanUserName = userName.trim().replace(/\s+/g, ' ');
  const isNameValid = cleanUserName.length >= 2;
  const isPhoneValid = phoneDigits.length === 10;
  const isFormReady = isNameValid && isPhoneValid;
  const isOtpReady = otpInput.length === 4;

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendTimer]);

  const handlePhoneChange = (text: string) => {
    const cleaned = text.replace(/\D/g, '').slice(0, 10);
    setPhoneDigits(cleaned);
    if (error) setError(null);
  };

  const handleSendOtp = () => {
    if (!isFormReady) return;
    setGeneratedOtp(TEMP_OTP);
    setOtpInput('');
    setError(null);
    setResendTimer(30);
    setStep('otp');
    showToast(`Temporary OTP: ${TEMP_OTP}`, 'info');
  };

  const handleResendOtp = () => {
    if (resendTimer > 0) return;
    setGeneratedOtp(TEMP_OTP);
    setOtpInput('');
    setError(null);
    setResendTimer(30);
    showToast(`Temporary OTP: ${TEMP_OTP}`, 'info');
  };

  const handleVerifyOtp = () => {
    if (!isOtpReady) return;
    if (otpInput !== generatedOtp) {
      setError('Incorrect OTP. Please check the code and try again.');
      return;
    }
    setError(null);
    loginWithPhone(`+91 ${formatIndianPhone(phoneDigits)}`, cleanUserName);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Image
            source={require('@/assets/images/icon.png')}
            style={[styles.logo, { borderColor: colors.border }]}
            resizeMode="cover"
          />
          <Text style={[styles.title, { color: colors.text }]}>
            {step === 'phone' ? 'Login to IPO Bar' : 'Verify OTP'}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {step === 'phone'
              ? 'Enter your name and mobile number to continue to your profile.'
              : `Enter the 4-digit OTP for ${cleanUserName} (+91 ${formatIndianPhone(phoneDigits)})`}
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {step === 'phone' ? (
            <>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                User Name
              </Text>
              <View
                style={[
                  styles.phoneInputWrap,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: isNameValid ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={colors.textMuted}
                />
                <TextInput
                  value={userName}
                  onChangeText={(text) => {
                    setUserName(text);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your full name"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={80}
                  autoFocus
                  style={[styles.phoneInput, { color: colors.text }]}
                  accessibilityLabel="User name"
                />
                {userName.length > 0 ? (
                  <Pressable
                    onPress={() => setUserName('')}
                    hitSlop={8}
                    accessibilityLabel="Clear user name"
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={colors.textMuted}
                    />
                  </Pressable>
                ) : null}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Mobile Number
              </Text>

              <View
                style={[
                  styles.phoneInputWrap,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: isPhoneValid ? colors.primary : colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.countryCode,
                    { borderRightColor: colors.borderStrong },
                  ]}
                >
                  <Text style={[styles.countryCodeText, { color: colors.text }]}>
                    +91
                  </Text>
                </View>
                <TextInput
                  value={phoneDigits}
                  onChangeText={handlePhoneChange}
                  placeholder="Enter 10-digit mobile number"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={10}
                  style={[styles.phoneInput, { color: colors.text }]}
                  accessibilityLabel="Mobile number"
                />
                {phoneDigits.length > 0 ? (
                  <Pressable
                    onPress={() => handlePhoneChange('')}
                    hitSlop={8}
                    accessibilityLabel="Clear phone number"
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={colors.textMuted}
                    />
                  </Pressable>
                ) : null}
              </View>

              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                {!isNameValid
                  ? 'Enter at least 2 characters for your name.'
                  : isPhoneValid
                    ? 'Details look good — tap Get OTP to continue.'
                    : `${phoneDigits.length}/10 digits entered`}
              </Text>

              <Pressable
                onPress={handleSendOtp}
                disabled={!isFormReady}
                accessibilityRole="button"
                accessibilityState={{ disabled: !isFormReady }}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  isFormReady
                    ? {
                        backgroundColor: colors.primary,
                        opacity: pressed ? 0.85 : 1,
                      }
                    : {
                        backgroundColor: colors.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                ]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    {
                      color: isFormReady ? colors.primaryText : colors.textMuted,
                    },
                  ]}
                >
                  Get OTP
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.otpHeaderRow}>
                <Pressable
                  onPress={() => {
                    setStep('phone');
                    setOtpInput('');
                    setError(null);
                  }}
                  hitSlop={8}
                  style={styles.changeNumberBtn}
                >
                  <Ionicons name="arrow-back" size={16} color={colors.primary} />
                  <Text style={[styles.changeNumberText, { color: colors.primary }]}>
                    Change number
                  </Text>
                </Pressable>
              </View>

              <View
                style={[
                  styles.demoBanner,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text style={[styles.demoText, { color: colors.textSecondary }]}>
                  Test mode OTP:{' '}
                  <Text style={{ color: colors.text, fontWeight: '800' }}>
                    {generatedOtp}
                  </Text>
                </Text>
                <Pressable
                  onPress={() => {
                    setOtpInput(generatedOtp);
                    setError(null);
                  }}
                  hitSlop={6}
                >
                  <Text style={[styles.fillText, { color: colors.primary }]}>
                    Fill
                  </Text>
                </Pressable>
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Enter 4-digit OTP
              </Text>
              <View style={styles.otpBoxesWrap}>
                {[0, 1, 2, 3].map((idx) => {
                  const char = otpInput[idx] ?? '';
                  const isActive = otpInput.length === idx || (idx === 3 && otpInput.length === 4);
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.otpBox,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: error
                            ? colors.danger
                            : isActive
                              ? colors.primary
                              : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.otpDigitText, { color: colors.text }]}>
                        {char}
                      </Text>
                    </View>
                  );
                })}
                <TextInput
                  value={otpInput}
                  onChangeText={(text) => {
                    setOtpInput(text.replace(/\D/g, '').slice(0, 4));
                    if (error) setError(null);
                  }}
                  keyboardType="number-pad"
                  maxLength={4}
                  autoFocus
                  caretHidden
                  textContentType="oneTimeCode"
                  style={styles.hiddenOtpInput}
                  accessibilityLabel="4-digit OTP"
                />
              </View>

              {error ? (
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {error}
                </Text>
              ) : null}

              <Pressable
                onPress={handleVerifyOtp}
                disabled={!isOtpReady}
                accessibilityRole="button"
                accessibilityState={{ disabled: !isOtpReady }}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  isOtpReady
                    ? {
                        backgroundColor: colors.primary,
                        opacity: pressed ? 0.85 : 1,
                      }
                    : {
                        backgroundColor: colors.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                ]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    {
                      color: isOtpReady ? colors.primaryText : colors.textMuted,
                    },
                  ]}
                >
                  Login
                </Text>
              </Pressable>

              <Pressable
                onPress={handleResendOtp}
                disabled={resendTimer > 0}
                style={styles.resendWrap}
              >
                <Text
                  style={[
                    styles.resendText,
                    {
                      color: resendTimer > 0 ? colors.textMuted : colors.primary,
                    },
                  ]}
                >
                  {resendTimer > 0
                    ? `Resend OTP in ${resendTimer}s`
                    : 'Resend OTP'}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
    paddingBottom: 110,
    gap: Spacing.xl,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: Spacing.xs,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 290,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  phoneInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    height: 50,
    gap: 10,
  },
  countryCode: {
    borderRightWidth: 1,
    paddingRight: 10,
  },
  countryCodeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  phoneInput: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  helperText: {
    fontSize: 12,
    marginTop: -4,
  },
  primaryBtn: {
    height: 48,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  otpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  changeNumberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  changeNumberText: {
    fontSize: 13,
    fontWeight: '700',
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  demoText: {
    flex: 1,
    fontSize: 12.5,
  },
  fillText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  otpBoxesWrap: {
    position: 'relative',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  otpBox: {
    flex: 1,
    height: 56,
    borderWidth: 1.5,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpDigitText: {
    fontSize: 22,
    fontWeight: '800',
  },
  hiddenOtpInput: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.01,
    fontSize: 22,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: -4,
  },
  resendWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  resendText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
