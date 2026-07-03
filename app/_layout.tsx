import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/context/auth';

function RootLayoutNav() {
  const { token, ageConfirmed, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inTabsGroup = segments[0] === '(tabs)';
    const inSplash = segments[0] === 'splash';

    if (!ageConfirmed) {
      if (!inSplash && segments[0] !== 'age-gate') {
        router.replace('/splash');
      }
      return;
    }

    if (!token && !inAuthGroup) {
      router.replace('/(auth)/login');
      return;
    }

    if (token && (inAuthGroup || inSplash || segments[0] === 'age-gate')) {
      router.replace('/(tabs)');
    }
  }, [token, ageConfirmed, loading, segments]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="splash" options={{ animation: 'none' }} />
        <Stack.Screen name="age-gate" options={{ animation: 'fade' }} />
        <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="+not-found" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}
