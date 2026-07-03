import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/auth';

const SPLASH_MIN_MS = 2000;

export default function SplashScreen() {
  const router = useRouter();
  const { ageConfirmed, token, loading } = useAuth();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [timerDone, setTimerDone] = useState(false);

  useEffect(() => {
    // Fade in logo
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    // Minimum hold timer
    const timer = setTimeout(() => setTimerDone(true), SPLASH_MIN_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Only navigate when both timer is done AND auth state is loaded
    if (!timerDone || loading) return;

    if (!ageConfirmed) {
      router.replace('/age-gate');
    } else if (!token) {
      router.replace('/(auth)/login');
    } else {
      router.replace('/(tabs)');
    }
  }, [timerDone, loading, ageConfirmed, token]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.logoWrap, { opacity: fadeAnim }]}>
        <View style={styles.wordmarkRow}>
          <Text style={styles.wordmark}>TobacTrak</Text>
          <View style={styles.dot} />
        </View>
        <Text style={styles.tagline}>Cigar Collection · Simplified</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1008',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    alignItems: 'flex-start',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  wordmark: {
    fontFamily: 'System',
    fontSize: 48,
    fontWeight: '800',
    color: '#F5EFE6',
    letterSpacing: -2.5,
    lineHeight: 52,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#D4A84B',
    marginLeft: 2,
    marginTop: 4,
  },
  tagline: {
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: 'rgba(245,239,230,0.35)',
    marginTop: 10,
  },
});
