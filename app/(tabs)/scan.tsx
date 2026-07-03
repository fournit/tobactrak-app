import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';

export default function ScanScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.label}>SCAN</Text>
        <Text style={styles.title}>Scan</Text>
        <Text style={styles.sub}>Barcode &amp; QR scanner coming soon</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: Colors.gold,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.inkInverse,
    letterSpacing: -0.5,
  },
  sub: {
    fontSize: 13,
    color: 'rgba(245,242,238,0.50)',
  },
});
