import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { IconChevronRight, IconTemperature } from '@tabler/icons-react-native';
import { useApi } from '@/hooks/useApi';
import { Colors } from '@/constants/colors';

interface Humidor {
  id: number;
  name: string;
  type: string | null;
  capacity: number | null;
  box_count: number;
  cigar_count: number;
  fill_pct: number | null;
  sensor_id: string | null;
}

function HumidorRow({ humidor, onPress }: { humidor: Humidor; onPress: () => void }) {
  const fillPct = humidor.fill_pct ?? 0;

  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowIcon}>
        <IconTemperature size={18} color={Colors.gold} strokeWidth={1.5} />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.rowName} numberOfLines={1}>{humidor.name}</Text>
          <View style={styles.rowRight}>
            <Text style={styles.rowCigars}>{humidor.cigar_count}</Text>
            <Text style={styles.rowCigarsLbl}>cigars</Text>
          </View>
        </View>
        {humidor.type && (
          <Text style={styles.rowType}>{humidor.type}{humidor.capacity ? ` · ${humidor.capacity} capacity` : ''}</Text>
        )}
        <View style={styles.progressRow}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(fillPct, 100)}%` }]} />
          </View>
          <Text style={styles.progressLbl}>{fillPct}%</Text>
        </View>
        <Text style={styles.rowBoxCount}>{humidor.box_count} {humidor.box_count === 1 ? 'box' : 'boxes'}</Text>
      </View>
      <IconChevronRight size={14} color={Colors.ink3} strokeWidth={2} />
    </TouchableOpacity>
  );
}

export default function HumidorsScreen() {
  const { apiFetch } = useApi();
  const router = useRouter();

  const [humidors, setHumidors] = useState<Humidor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/api/humidors');
      if (!res) return;
      const data = await res.json();
      setHumidors(Array.isArray(data) ? data : data.humidors || []);
      setError('');
    } catch {
      setError('Failed to load humidors');
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator color={Colors.gold} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.navbar}>
        <Text style={styles.navTitle}>Humidors</Text>
      </View>

      <FlatList
        data={humidors}
        keyExtractor={(h) => String(h.id)}
        renderItem={({ item }) => (
          <HumidorRow
            humidor={item}
            onPress={() => router.push(`/humidors/${item.id}` as any)}
          />
        )}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.gold} />
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No humidors yet</Text>
            <Text style={styles.emptySub}>Add a humidor to start tracking your collection</Text>
          </View>
        }
        contentContainerStyle={humidors.length === 0 ? { flex: 1 } : { paddingBottom: 32 }}
      />
    </SafeAreaView>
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
  },
  navbar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  navTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Colors.bg,
    gap: 12,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.goldDim,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowBody: {
    flex: 1,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  rowName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.3,
    flex: 1,
    marginRight: 8,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  rowCigars: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.gold,
    letterSpacing: -0.5,
    lineHeight: 20,
  },
  rowCigarsLbl: {
    fontSize: 8,
    color: Colors.ink3,
  },
  rowType: {
    fontSize: 11,
    color: Colors.ink3,
    marginBottom: 6,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    backgroundColor: Colors.border2,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 3,
    backgroundColor: Colors.gold,
    borderRadius: 2,
  },
  progressLbl: {
    fontSize: 9,
    color: Colors.ink3,
    fontWeight: '500',
    minWidth: 28,
    textAlign: 'right',
  },
  rowBoxCount: {
    fontSize: 10,
    color: Colors.ink3,
  },
  separator: {
    height: 0.5,
    backgroundColor: Colors.border,
    marginLeft: 16,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.4,
  },
  emptySub: {
    fontSize: 13,
    color: Colors.ink3,
    textAlign: 'center',
  },
});
