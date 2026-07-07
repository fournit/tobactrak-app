import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { IconScan, IconChevronRight } from '@tabler/icons-react-native';
import { useApi } from '@/hooks/useApi';
import { useAuth } from '@/context/auth';
import { Colors } from '@/constants/colors';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Humidor {
  id: number;
  name: string;
  capacity: number | null;
  box_count: number;
  cigar_count: number;
  fill_pct: number | null;
}

interface RecentSmoke {
  id: number;
  smoked_at: string;
  rating: number | null;
  occasion_name: string | null;
  box_id: number | null;
  marca: string | null;
  line: string | null;
  vitola: string | null;
}

interface DashboardData {
  totals: {
    boxes: number;
    cigars: number;
    marcas: number;
    humidors: number;
  };
  humidors: Humidor[];
  recently_smoked: RecentSmoke[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function relativeDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  const month = date.toLocaleString('en-US', { month: 'short' });
  return `${month} ${date.getDate()}`;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const { apiFetch } = useApi();
  const { logout } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/api/dashboard');
      if (!res) return;
      if (!res.ok) {
        setError('Failed to load dashboard');
        return;
      }
      const json = await res.json();
      setData(json);
      setError('');
    } catch {
      setError('Network error — check your connection');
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

  // ── Loading state ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={Colors.gold} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────────

  if (error && !data) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const totals = data?.totals;
  const humidors = data?.humidors ?? [];
  const recentSmokes = data?.recently_smoked ?? [];

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Nav bar */}
      <View style={styles.navbar}>
        <View style={styles.wordmarkRow}>
          <Text style={styles.wordmark}>TobacTrak</Text>
          <View style={styles.wordmarkDot} />
        </View>
        <TouchableOpacity onPress={logout} style={styles.avatar}>
          <Text style={styles.avatarText}>TF</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.gold} />
        }
      >
        {/* Greeting */}
        <Text style={styles.greeting}>{greeting()}</Text>
        <Text style={styles.headline}>Your collection.</Text>

        {/* Metrics */}
        <View style={styles.metrics}>
          <View style={styles.metricCard}>
            <Text style={styles.metricVal}>{totals?.boxes ?? 0}</Text>
            <Text style={styles.metricLbl}>BOXES</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={[styles.metricVal, styles.metricValGold]}>{totals?.cigars ?? 0}</Text>
            <Text style={styles.metricLbl}>CIGARS</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricVal}>{totals?.marcas ?? 0}</Text>
            <Text style={styles.metricLbl}>MARCAS</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricVal}>{totals?.humidors ?? 0}</Text>
            <Text style={styles.metricLbl}>HUMIDORS</Text>
          </View>
        </View>

        {/* Humidors card */}
        {humidors.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardLabel}>HUMIDORS</Text>
            </View>
            {humidors.map((h, i) => (
              <TouchableOpacity
                key={h.id}
                style={[styles.humidorRow, i < humidors.length - 1 && styles.humidorRowBorder]}
                onPress={() => router.push(`/humidors/${h.id}` as any)}
                activeOpacity={0.7}
              >
                <View style={styles.humidorRowLeft}>
                  <Text style={styles.humidorName}>{h.name}</Text>
                  <Text style={styles.humidorSub}>{h.box_count} boxes</Text>
                  {h.fill_pct !== null && (
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${Math.min(h.fill_pct, 100)}%` }]} />
                    </View>
                  )}
                </View>
                <View style={styles.humidorRowRight}>
                  <Text style={styles.humidorCount}>{h.cigar_count}</Text>
                  <Text style={styles.humidorCountLbl}>cigars</Text>
                  {h.fill_pct !== null && (
                    <View style={styles.fillBadge}>
                      <Text style={styles.fillBadgeText}>{h.fill_pct}%</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Recently smoked card */}
        {recentSmokes.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardLabel}>RECENTLY SMOKED</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/journal')}>
                <Text style={styles.cardLink}>See all ›</Text>
              </TouchableOpacity>
            </View>
            {recentSmokes.map((s, i) => (
              <TouchableOpacity
                key={s.id}
                style={[styles.smokeRow, i < recentSmokes.length - 1 && styles.smokeRowBorder]}
                onPress={() => s.box_id && router.push(`/boxes/${s.box_id}` as any)}
                activeOpacity={0.7}
              >
                <View style={styles.smokeLeft}>
                  <Text style={styles.smokeName}>
                    {[s.marca, s.line].filter(Boolean).join(' ')}
                    {s.vitola ? ` · ${s.vitola}` : ''}
                  </Text>
                  <Text style={styles.smokeSub}>
                    {[s.occasion_name].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <View style={styles.smokeRight}>
                  <Text style={styles.smokeDate}>{relativeDate(s.smoked_at)}</Text>
                  {s.rating && <Text style={styles.smokeRating}>{s.rating}</Text>}
                  <IconChevronRight size={12} color={Colors.ink3} strokeWidth={2} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Empty state */}
        {humidors.length === 0 && recentSmokes.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Welcome to TobacTrak</Text>
            <Text style={styles.emptySub}>Scan your first box to get started.</Text>
          </View>
        )}

        {/* Scan CTA */}
        <TouchableOpacity
          style={styles.scanBtn}
          onPress={() => router.push('/(tabs)/scan')}
          activeOpacity={0.85}
        >
          <IconScan size={18} color="#F5EFE6" strokeWidth={1.75} />
          <Text style={styles.scanBtnText}>Scan a box</Text>
        </TouchableOpacity>

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  errorText: {
    fontSize: 14,
    color: Colors.ink2,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  retryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: Colors.ink,
    borderRadius: 8,
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkInverse,
  },

  // Nav
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.bg,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  wordmark: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.6,
    lineHeight: 20,
  },
  wordmarkDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.gold,
    marginLeft: 2,
    marginTop: 2,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.inkInverse,
  },

  // Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 16,
  },

  // Greeting
  greeting: {
    fontSize: 11,
    color: Colors.ink3,
    marginBottom: 2,
  },
  headline: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.8,
    marginBottom: 16,
  },

  // Metrics
  metrics: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  metricCard: {
    flex: 1,
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.8,
    lineHeight: 26,
    marginBottom: 3,
  },
  metricValGold: {
    color: Colors.gold,
  },
  metricLbl: {
    fontSize: 7,
    color: Colors.ink3,
    letterSpacing: 0.5,
  },

  // Card
  card: {
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardLabel: {
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 0.8,
    color: Colors.ink3,
  },
  cardLink: {
    fontSize: 9,
    color: Colors.gold,
    fontWeight: '500',
  },

  // Humidor rows
  humidorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
  },
  humidorRowBorder: {
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  humidorRowLeft: {
    flex: 1,
    marginRight: 12,
  },
  humidorName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.ink,
    marginBottom: 1,
  },
  humidorSub: {
    fontSize: 9,
    color: Colors.ink2,
    marginBottom: 5,
  },
  progressTrack: {
    height: 2,
    backgroundColor: Colors.border,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: 2,
    backgroundColor: Colors.gold,
    borderRadius: 1,
  },
  humidorRowRight: {
    alignItems: 'flex-end',
    gap: 3,
  },
  humidorCount: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.4,
    lineHeight: 18,
  },
  humidorCountLbl: {
    fontSize: 8,
    color: Colors.ink3,
  },
  fillBadge: {
    backgroundColor: Colors.goldDim,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  fillBadgeText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.gold,
  },

  // Smoke rows
  smokeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  smokeRowBorder: {
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  smokeLeft: {
    flex: 1,
    marginRight: 10,
  },
  smokeName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.ink,
    marginBottom: 2,
  },
  smokeSub: {
    fontSize: 9,
    color: Colors.ink2,
  },
  smokeRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  smokeDate: {
    fontSize: 9,
    color: Colors.ink3,
  },
  smokeRating: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.gold,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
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
  },

  // Scan CTA
  scanBtn: {
    backgroundColor: Colors.ink,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  scanBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.inkInverse,
    letterSpacing: -0.2,
  },
  bottomPad: {
    height: 20,
  },
});
