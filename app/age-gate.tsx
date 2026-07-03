import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/auth';

export default function AgeGateScreen() {
  const { confirmAge, token } = useAuth();
  const router = useRouter();

  async function handleConfirm() {
    await confirmAge();
    if (token) {
      router.replace('/(tabs)');
    } else {
      router.replace('/(auth)/login');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.wordmarkRow}>
          <Text style={styles.wordmark}>TobacTrak</Text>
          <View style={styles.dot} />
        </View>

        <View style={styles.body}>
          <Text style={styles.heading}>Age Verification</Text>
          <Text style={styles.sub}>
            TobacTrak is intended for adults only. You must be 18 years or older to use this app.
          </Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.btnPrimary} onPress={handleConfirm} activeOpacity={0.85}>
            <Text style={styles.btnPrimaryText}>I am 18 or older</Text>
          </TouchableOpacity>
          <Text style={styles.disclaimer}>
            By continuing you confirm you meet the minimum age requirement in your region.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1008',
  },
  content: {
    flex: 1,
    paddingHorizontal: 32,
    paddingTop: 80,
    paddingBottom: 48,
    justifyContent: 'space-between',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  wordmark: {
    fontSize: 28,
    fontWeight: '800',
    color: '#F5EFE6',
    letterSpacing: -1,
    lineHeight: 30,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D4A84B',
    marginLeft: 2,
    marginTop: 3,
  },
  body: {
    gap: 12,
  },
  heading: {
    fontSize: 32,
    fontWeight: '800',
    color: '#F5EFE6',
    letterSpacing: -1,
    lineHeight: 36,
  },
  sub: {
    fontSize: 15,
    color: 'rgba(245,239,230,0.60)',
    lineHeight: 22,
  },
  actions: {
    gap: 16,
  },
  btnPrimary: {
    backgroundColor: '#B5892A',
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F5EFE6',
    letterSpacing: -0.2,
  },
  disclaimer: {
    fontSize: 11,
    color: 'rgba(245,239,230,0.30)',
    textAlign: 'center',
    lineHeight: 16,
  },
});
