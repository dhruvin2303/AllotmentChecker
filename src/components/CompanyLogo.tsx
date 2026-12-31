import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

const FALLBACK_COLORS = [
  { bg: '#262B33', fg: '#F1F5F9' },
  { bg: '#301F24', fg: '#FCA5A5' },
  { bg: '#1B2D24', fg: '#86EFAC' },
  { bg: '#1B2738', fg: '#7CC4FA' },
  { bg: '#2D2418', fg: '#FCD34D' },
  { bg: '#261F36', fg: '#C4B5FD' },
];

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getPalette(seed: string) {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return FALLBACK_COLORS[sum % FALLBACK_COLORS.length]!;
}

interface CompanyLogoProps {
  id: string;
  name: string;
  logoUrl?: string;
  size?: number;
  radius?: number;
  borderColor?: string;
}

export function CompanyLogo({
  id,
  name,
  logoUrl,
  size = 50,
  radius = 14,
  borderColor = 'rgba(255,255,255,0.12)',
}: CompanyLogoProps) {
  const [failed, setFailed] = useState(false);
  const canShowImage = Boolean(logoUrl && /^https:\/\//i.test(logoUrl) && !failed);
  const tone = getPalette(id);

  if (canShowImage) {
    return (
      <View
        style={[
          styles.imageTile,
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderColor,
          },
        ]}
      >
        <Image
          source={{ uri: logoUrl }}
          style={styles.image}
          resizeMode="contain"
          onError={() => setFailed(true)}
          accessibilityLabel={`${name} logo`}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.fallbackTile,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: tone.bg,
        },
      ]}
    >
      <Text
        style={[
          styles.fallbackText,
          { color: tone.fg, fontSize: Math.max(12, Math.round(size * 0.31)) },
        ]}
        numberOfLines={1}
      >
        {getInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  imageTile: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    padding: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallbackTile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
