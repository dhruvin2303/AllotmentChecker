import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
} from 'react-native';

const DARK_GREY_BG = '#2B2F32';

interface AppSplashScreenProps {
  ready: boolean;
  onFinish: () => void;
}

export function AppSplashScreen({ ready, onFinish }: AppSplashScreenProps) {
  const [containerOpacity] = useState(() => new Animated.Value(1));
  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [logoScale] = useState(() => new Animated.Value(0.84));
  const onFinishRef = useRef(onFinish);
  useEffect(() => { onFinishRef.current = onFinish; }, [onFinish]);

  const [minTimeDone, setMinTimeDone] = useState(false);
  const [timedOut, setFadingOut] = useState(false);
  const fadingOut = timedOut || (minTimeDone && ready);

  const useNativeDriver = Platform.OS !== 'web';

  // Entry animation + minimum splash duration timer (StrictMode-safe)
  useEffect(() => {
    const entryAnim = Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 950,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      }),
    ]);
    entryAnim.start();

    const timer = setTimeout(() => {
      setMinTimeDone(true);
    }, 1500);

    // Hard safety fallback: never leave splash screen stuck even if hydration stalls
    const safetyTimer = setTimeout(() => {
      setFadingOut(true);
    }, 2500);

    return () => {
      entryAnim.stop();
      clearTimeout(timer);
      clearTimeout(safetyTimer);
    };
  }, [logoOpacity, logoScale, useNativeDriver]);

  // Fade out and unmount cleanly (with hard timeout in case animation callback skips on web)
  useEffect(() => {
    if (!fadingOut) return;
    const exitAnim = Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 420,
      easing: Easing.out(Easing.ease),
      useNativeDriver,
    });
    exitAnim.start(() => {
      onFinishRef.current();
    });

    const forceFinish = setTimeout(() => {
      onFinishRef.current();
    }, 480);

    return () => {
      exitAnim.stop();
      clearTimeout(forceFinish);
    };
  }, [fadingOut, containerOpacity, useNativeDriver]);

  return (
    <Animated.View
      pointerEvents={fadingOut ? 'none' : 'auto'}
      style={[styles.overlay, { opacity: containerOpacity }]}
    >
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <Image
          source={require('@/assets/images/icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: DARK_GREY_BG,
    zIndex: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoWrap: {
    width: 248,
    height: 248,
    borderRadius: 42,
    borderWidth: 9,
    borderColor: '#B0B7BF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
});
