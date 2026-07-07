import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import {
  IconChevronLeft,
  IconChevronRight,
  IconEdit,
  IconWifi,
} from '@tabler/icons-react-native';
import { Colors } from '@/constants/colors';

const API_BASE = 'https://app.tobactrak.com';

interface Humidor {
  id: number;
  name: string;
  type: string | null;
  capacity: number | null;
  location_note: string | null;
  sensor_id: string | null;
  box_count: number;
  cigar_count: number;
  fill_pct: number | null;
  temp_setpoint: number | null;
  humidity_setpoint: number | null;
}

interface Box {
  id: number;
  marca: string;
  line: string | null;
  vitola: string | null;
  wrapper: string | null;
  current_qty: number;
  starting_qty: number;
}

function MiniDotGrid({ total, remaining }: { total: number; remaining: number }) {
  const capped = Math.min(total, 25);
  const dots = Array.from({ length: capped }, (_, i) => i < remaining);
  return (
    <View style={styles.miniDots}>
      {dots.map((active, i) => (
        <View key={i} style={[styles.miniDot, active ? styles.miniDotActive : styles.miniDotSmoked]} />
      ))}
    </View>
  );
}

function MetaField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={styles.metaField}>
      <Text style={styles.metaFieldLbl}>{label}</Text>
      <Text style={styles.metaFieldVal}>{value || '—'}</Text>
    </View>
  );
}

export default function HumidorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [humidor, setHumidor] = useState<Humidor | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadData();
  }, [id]);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);
      const token = await SecureStore.getItemAsync('tobactrak_jwt');
      if (!token) { router.replace('/login'); return; }

      const [humRes, boxRes] = await Promise.all([
        fetch(`${API_BASE}/api/humidors/${id}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/boxes?humidor_id=${id}`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (!humRes.ok) { setError('Humidor not found'); return; }
      const humData = await humRes.json();
      setHumidor(humData);

      if (boxRes.ok) {
        const boxData = await boxRes.json();
        setBoxes(Array.isArray(boxData) ? boxData : []);
      }
    } catch {
      setError('Failed to load humidor');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator color={Colors.gold} />
      </View>
    );
  }

  if (error || !humidor) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{error || 'Humidor not found'}</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const fillPct = humidor.fill_pct ?? 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* Nav bar */}
      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.navBack}>
          <IconChevronLeft size={20} color={Colors.gold} strokeWidth={2} />
          <Text style={styles.navBackText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>Humidor</Text>
        <TouchableOpacity
          style={styles.navEdit}
          onPress={() => router.push(`/humidors/${humidor.id}/edit` as any)}
        >
          <IconEdit size={18} color={Colors.gold} strokeWidth={1.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >

        {/* Dark hero */}
        <View style={styles.hero}>
          <Text style={styles.heroName}>{humidor.name}</Text>
          {humidor.type && (
            <Text style={styles.heroType}>{humidor.type.toUpperCase()}</Text>
          )}
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={[styles.heroStatVal, { color: Colors.gold }]}>{humidor.box_count}</Text>
              <Text style={styles.heroStatLbl}>BOXES</Text>
            </View>
            <View style={[styles.heroStat, styles.heroStatBorder]}>
              <Text style={styles.heroStatVal}>{humidor.cigar_count}</Text>
              <Text style={styles.heroStatLbl}>CIGARS</Text>
            </View>
            <View style={[styles.heroStat, styles.heroStatBorder]}>
              <Text style={styles.heroStatVal}>{fillPct}%</Text>
              <Text style={styles.heroStatLbl}>FULL</Text>
            </View>
          </View>
        </View>

        {/* Sensor strip */}
        <View style={styles.sensorStrip}>
          <View style={styles.sensorLeft}>
            <View style={[styles.sensorDot, humidor.sensor_id ? styles.sensorDotActive : styles.sensorDotInactive]} />
            <Text style={styles.sensorLabel}>
              {humidor.sensor_id ? 'SensorPush' : 'No sensor'}
            </Text>
          </View>
          {humidor.sensor_id ? (
            <View style={styles.sensorReadings}>
              <View style={styles.sensorReading}>
                <Text style={styles.sensorVal}>—°</Text>
                <Text style={styles.sensorUnit}>TEMP F</Text>
              </View>
              <View style={styles.sensorReading}>
                <Text style={styles.sensorVal}>—%</Text>
                <Text style={styles.sensorUnit}>HUMID</Text>
              </View>
            </View>
          ) : (
            <TouchableOpacity onPress={() => console.log('TODO: add sensor')}>
              <Text style={styles.sensorAddLink}>Add sensor ›</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Boxes section */}
        {boxes.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLbl}>BOXES · {boxes.length}</Text>
            </View>
            {boxes.map((box) => {
              const displayName = box.line || box.marca;
              const sub = [box.vitola, box.wrapper].filter(Boolean).join(' · ');
              return (
                <TouchableOpacity
                  key={box.id}
                  style={styles.boxRow}
                  onPress={() => router.push(`/boxes/${box.id}` as any)}
                  activeOpacity={0.7}
                >
                  <MiniDotGrid total={box.starting_qty} remaining={box.current_qty} />
                  <View style={styles.boxInfo}>
                    <Text style={styles.boxMarca}>{box.marca.toUpperCase()}</Text>
                    <Text style={styles.boxName} numberOfLines={1}>{displayName}</Text>
                    {sub ? <Text style={styles.boxSub} numberOfLines={1}>{sub}</Text> : null}
                  </View>
                  <View style={styles.boxRight}>
                    <Text style={styles.boxQty}>{box.current_qty}</Text>
                    <Text style={styles.boxQtyLbl}>remaining</Text>
                  </View>
                  <IconChevronRight size={12} color={Colors.ink3} strokeWidth={2} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {boxes.length === 0 && (
          <View style={styles.emptyBoxes}>
            <Text style={styles.emptyBoxesText}>No boxes in this humidor</Text>
          </View>
        )}

        {/* Info card */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>HUMIDOR INFO</Text>
          <View style={styles.metaGrid}>
            <MetaField label="TYPE" value={humidor.type} />
            <MetaField
              label="CAPACITY"
              value={humidor.capacity ? `${humidor.capacity} cigars` : null}
            />
            <MetaField label="LOCATION" value={humidor.location_note} />
            <MetaField
              label="SETPOINTS"
              value={humidor.temp_setpoint && humidor.humidity_setpoint
                ? `${humidor.temp_setpoint}°F · ${humidor.humidity_setpoint}% RH`
                : null}
            />
          </View>
          {humidor.capacity && (
            <View style={styles.fillWrap}>
              <View style={styles.fillHeader}>
                <Text style={styles.fillLbl}>FILL LEVEL</Text>
                <Text style={styles.fillPct}>{fillPct}%</Text>
              </View>
              <View style={styles.fillTrack}>
                <View style={[styles.fillBar, { width: `${Math.min(fillPct, 100)}%` }]} />
              </View>
              <Text style={styles.fillSub}>
                {humidor.cigar_count} of {humidor.capacity} capacity
              </Text>
            </View>
          )}
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg,
  },
  errorText: {
    fontSize: 14,
    color: Colors.ink2,
    marginBottom: 16,
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backBtnText: {
    fontSize: 14,
    color: Colors.gold,
    fontWeight: '500',
  },

  // Nav
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border2,
    backgroundColor: Colors.bg,
  },
  navBack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 64,
  },
  navBackText: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.gold,
  },
  navTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  navEdit: {
    minWidth: 64,
    alignItems: 'flex-end',
  },

  scroll: {
    flex: 1,
  },

  // Hero
  hero: {
    backgroundColor: Colors.bgDark,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 18,
  },
  heroName: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.inkInverse,
    letterSpacing: -0.6,
    marginBottom: 4,
  },
  heroType: {
    fontSize: 9,
    color: 'rgba(245,242,238,0.45)',
    letterSpacing: 1,
    marginBottom: 16,
  },
  heroStats: {
    flexDirection: 'row',
  },
  heroStat: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatBorder: {
    borderLeftWidth: 0.5,
    borderLeftColor: 'rgba(245,242,238,0.10)',
  },
  heroStatVal: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.inkInverse,
    letterSpacing: -0.8,
    lineHeight: 24,
    marginBottom: 3,
  },
  heroStatLbl: {
    fontSize: 8,
    color: 'rgba(245,242,238,0.40)',
    letterSpacing: 0.6,
  },

  // Sensor strip
  sensorStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.goldDim,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.goldBorder,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  sensorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sensorDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  sensorDotActive: {
    backgroundColor: Colors.success,
  },
  sensorDotInactive: {
    backgroundColor: Colors.ink3,
  },
  sensorLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: Colors.ink,
    letterSpacing: 0.3,
  },
  sensorReadings: {
    flexDirection: 'row',
    gap: 16,
  },
  sensorReading: {
    alignItems: 'flex-end',
  },
  sensorVal: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  sensorUnit: {
    fontSize: 7,
    color: Colors.ink3,
    letterSpacing: 0.5,
  },
  sensorAddLink: {
    fontSize: 11,
    color: Colors.gold,
    fontWeight: '500',
  },

  // Boxes section
  section: {
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionLbl: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.ink3,
    letterSpacing: 0.8,
  },
  boxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 7,
    gap: 10,
  },
  miniDots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    width: 52,
    flexShrink: 0,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  miniDotActive: {
    backgroundColor: Colors.gold,
  },
  miniDotSmoked: {
    backgroundColor: 'rgba(26,23,20,0.12)',
  },
  boxInfo: {
    flex: 1,
    minWidth: 0,
  },
  boxMarca: {
    fontSize: 8,
    letterSpacing: 0.6,
    color: Colors.ink3,
    marginBottom: 2,
  },
  boxName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.2,
  },
  boxSub: {
    fontSize: 10,
    color: Colors.ink3,
    marginTop: 1,
  },
  boxRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  boxQty: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.gold,
    letterSpacing: -0.5,
    lineHeight: 20,
  },
  boxQtyLbl: {
    fontSize: 8,
    color: Colors.ink3,
  },

  emptyBoxes: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 8,
    alignItems: 'center',
  },
  emptyBoxesText: {
    fontSize: 13,
    color: Colors.ink3,
  },

  // Info card
  card: {
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border,
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 14,
  },
  cardLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.ink3,
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 4,
  },
  metaField: {
    width: '47%',
  },
  metaFieldLbl: {
    fontSize: 8,
    color: Colors.ink3,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  metaFieldVal: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  fillWrap: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: Colors.border,
  },
  fillHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fillLbl: {
    fontSize: 8,
    color: Colors.ink3,
    letterSpacing: 0.6,
  },
  fillPct: {
    fontSize: 8,
    fontWeight: '600',
    color: Colors.gold,
  },
  fillTrack: {
    height: 4,
    backgroundColor: Colors.border2,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 4,
  },
  fillBar: {
    height: 4,
    backgroundColor: Colors.gold,
    borderRadius: 2,
  },
  fillSub: {
    fontSize: 10,
    color: Colors.ink3,
  },
});
