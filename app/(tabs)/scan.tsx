import { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCallback } from 'react';
import { IconX, IconBolt } from '@tabler/icons-react-native';
import { useApi } from '@/hooks/useApi';
import { Colors } from '@/constants/colors';

export default function ScanScreen() {
  const { apiFetch } = useApi();
  const router = useRouter();

  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [scanning, setScanning] = useState(true);
  const [looking, setLooking] = useState(false);
  const lastScanned = useRef<string | null>(null);

  // Reset scanner state when tab comes into focus
  useFocusEffect(
    useCallback(() => {
      setScanning(true);
      setLooking(false);
      lastScanned.current = null;
    }, [])
  );

  async function handleBarcode(data: string) {
    // Debounce — don't re-scan the same code while processing
    if (!scanning || looking || data === lastScanned.current) return;
    lastScanned.current = data;
    setScanning(false);
    setLooking(true);

    try {
      const res = await apiFetch(`/api/boxes/barcode/${encodeURIComponent(data)}`);
      if (!res) {
        reset();
        return;
      }

      if (res.status === 404) {
        // No box found — offer to add
        Alert.alert(
          'Box not found',
          `No box matched barcode: ${data}`,
          [
            { text: 'Scan again', onPress: reset },
            { text: 'Add box', onPress: () => {
              reset();
              // TODO: navigate to add box screen with barcode pre-filled
              Alert.alert('Coming soon', 'Add box flow not yet built');
            }},
          ]
        );
        return;
      }

      if (!res.ok) {
        Alert.alert('Error', 'Failed to look up barcode', [{ text: 'OK', onPress: reset }]);
        return;
      }

      const data2 = await res.json();

      // Single box match — go straight to detail
      if (!Array.isArray(data2)) {
        router.push(`/boxes/${data2.id}` as any);
        return;
      }

      // Multiple box matches
      if (data2.length === 1) {
        router.push(`/boxes/${data2[0].id}` as any);
        return;
      }

      if (data2.length > 1) {
        // Show picker for multiple matches
        Alert.alert(
          'Multiple boxes found',
          'Select a box:',
          [
            ...data2.map((box: any) => ({
              text: `${box.marca} ${box.line || ''} (${box.current_qty} left)`.trim(),
              onPress: () => router.push(`/boxes/${box.id}` as any),
            })),
            { text: 'Cancel', onPress: reset },
          ]
        );
        return;
      }

      // Empty array
      Alert.alert('Not found', 'No boxes matched that barcode', [{ text: 'OK', onPress: reset }]);
    } catch {
      Alert.alert('Error', 'Network error — try again', [{ text: 'OK', onPress: reset }]);
    } finally {
      setLooking(false);
    }
  }

  function reset() {
    lastScanned.current = null;
    setScanning(true);
    setLooking(false);
  }

  // Permission not yet determined
  if (!permission) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator color={Colors.gold} />
        </View>
      </SafeAreaView>
    );
  }

  // Permission denied
  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <Text style={styles.permTitle}>Camera access needed</Text>
          <Text style={styles.permSub}>TobacTrak needs camera access to scan cigar box barcodes.</Text>
          <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
            <Text style={styles.permBtnText}>Allow camera</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.fullscreen}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'],
        }}
        onBarcodeScanned={scanning ? ({ data }) => handleBarcode(data) : undefined}
      />

      {/* Overlay */}
      <View style={styles.overlay}>

        {/* Top bar */}
        <SafeAreaView edges={['top']}>
          <View style={styles.topBar}>
            <Text style={styles.topLabel}>SCAN</Text>
            <TouchableOpacity
              style={styles.torchBtn}
              onPress={() => setTorch((t) => !t)}
            >
              <IconBolt
                size={20}
                color={torch ? Colors.gold : Colors.inkInverse}
                strokeWidth={1.75}
              />
            </TouchableOpacity>
          </View>
        </SafeAreaView>

        {/* Finder */}
        <View style={styles.finderWrap}>
          <View style={styles.finder}>
            {/* Corner marks */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <Text style={styles.finderHint}>
            {looking ? 'Looking up…' : 'Point at a barcode or QR code'}
          </Text>
          {looking && (
            <ActivityIndicator color={Colors.gold} style={{ marginTop: 12 }} />
          )}
        </View>

        {/* Bottom */}
        <SafeAreaView edges={['bottom']}>
          <View style={styles.bottomBar}>
            <Text style={styles.bottomHint}>Scan a cigar box to view or log</Text>
          </View>
        </SafeAreaView>

      </View>
    </View>
  );
}

const FINDER_SIZE = 260;
const CORNER_SIZE = 24;
const CORNER_THICKNESS = 3;

const styles = StyleSheet.create({
  fullscreen: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  permTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.inkInverse,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  permSub: {
    fontSize: 13,
    color: 'rgba(245,242,238,0.55)',
    textAlign: 'center',
    lineHeight: 20,
  },
  permBtn: {
    backgroundColor: Colors.gold,
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 8,
  },
  permBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkInverse,
  },

  overlay: {
    flex: 1,
    justifyContent: 'space-between',
  },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  topLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkInverse,
    letterSpacing: 1.4,
  },
  torchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(245,242,238,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  finderWrap: {
    alignItems: 'center',
  },
  finder: {
    width: FINDER_SIZE,
    height: FINDER_SIZE,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: Colors.gold,
    borderTopLeftRadius: 4,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: Colors.gold,
    borderTopRightRadius: 4,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: Colors.gold,
    borderBottomLeftRadius: 4,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: Colors.gold,
    borderBottomRightRadius: 4,
  },
  finderHint: {
    fontSize: 12,
    color: 'rgba(245,242,238,0.60)',
    marginTop: 16,
    letterSpacing: 0.2,
  },

  bottomBar: {
    alignItems: 'center',
    paddingBottom: 16,
  },
  bottomHint: {
    fontSize: 11,
    color: 'rgba(245,242,238,0.40)',
    letterSpacing: 0.3,
  },
});
