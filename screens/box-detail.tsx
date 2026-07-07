import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import {
  IconChevronLeft,
  IconSmoking,
  IconArrowsExchange,
  IconEdit,
  IconMinus,
  IconPlus,
} from '@tabler/icons-react-native';
import { Colors } from '@/constants/colors';

const API_BASE = 'https://app.tobactrak.com';

interface Box {
  id: number;
  marca: string;
  line: string | null;
  vitola: string | null;
  country_of_origin: string | null;
  wrapper: string | null;
  binder: string | null;
  filler: string | null;
  vintage_year: number | null;
  box_code: string | null;
  purchase_date: string | null;
  purchase_price: number | null;
  vendor: string | null;
  starting_qty: number;
  current_qty: number;
  per_cigar_cost: number | null;
  value_remaining: number | null;
  box_match_count: number;
  humidor_id: number | null;
}

interface SmokeEvent {
  id: number;
  smoked_at: string;
  occasion_tag?: string;
  rating: number | null;
  notes: string | null;
  pairing: string | null;
}

function DotGrid({ total, remaining }: { total: number; remaining: number }) {
  const dots = Array.from({ length: total }, (_, i) => i < remaining);
  return (
    <View style={styles.dotGrid}>
      {dots.map((active, i) => (
        <View
          key={i}
          style={[styles.dot, active ? styles.dotActive : styles.dotSmoked]}
        />
      ))}
    </View>
  );
}

function StatRow({ remaining, smoked, pct }: { remaining: number; smoked: number; pct: number }) {
  return (
    <View style={styles.statRow}>
      <View style={styles.statCell}>
        <Text style={[styles.statVal, { color: Colors.gold }]}>{remaining}</Text>
        <Text style={styles.statLbl}>REMAINING</Text>
      </View>
      <View style={[styles.statCell, styles.statCellBorder]}>
        <Text style={[styles.statVal, { color: Colors.ink }]}>{smoked}</Text>
        <Text style={styles.statLbl}>SMOKED</Text>
      </View>
      <View style={[styles.statCell, styles.statCellBorder]}>
        <Text style={[styles.statVal, { color: Colors.ink2 }]}>{pct}%</Text>
        <Text style={styles.statLbl}>LEFT</Text>
      </View>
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

function SmokeRow({ event }: { event: SmokeEvent }) {
  const date = new Date(event.smoked_at);
  const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const sub = [event.occasion_tag, event.pairing ? `paired with ${event.pairing}` : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <TouchableOpacity style={styles.smokeRow} onPress={() => console.log('TODO: navigate to journal entry', event.id)}>
      <View style={styles.smokeRowLeft}>
        <Text style={styles.smokeName}>{label}</Text>
        {sub ? <Text style={styles.smokeSub}>{sub}</Text> : null}
      </View>
      {event.rating != null && (
        <View style={styles.smokeRating}>
          <Text style={styles.smokeRatingText}>{event.rating.toFixed(1)}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function BoxDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [box, setBox] = useState<Box | null>(null);
  const [smokeEvents, setSmokeEvents] = useState<SmokeEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [smokeModalVisible, setSmokeModalVisible] = useState(false);
  const [smokeQty, setSmokeQty] = useState(1);
  const [pulling, setPulling] = useState(false);

  useEffect(() => {
    if (!id) return;
    loadBox();
  }, [id]);

  async function loadBox() {
    try {
      setLoading(true);
      setError(null);
      const token = await SecureStore.getItemAsync('tobactrak_jwt');
      if (!token) { router.replace('/login'); return; }

      const [boxRes, smokeRes] = await Promise.all([
        fetch(`${API_BASE}/api/boxes/${id}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/smoke?box_id=${id}&limit=5`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (!boxRes.ok) { setError('Box not found'); return; }
      const boxData = await boxRes.json();
      setBox(boxData);

      if (smokeRes.ok) {
        const smokeData = await smokeRes.json();
        setSmokeEvents(Array.isArray(smokeData) ? smokeData : smokeData.events || []);
      }
    } catch (e) {
      setError('Failed to load box');
    } finally {
      setLoading(false);
    }
  }

  async function handlePull() {
    if (!box) return;
    setPulling(true);
    try {
      const token = await SecureStore.getItemAsync('tobactrak_jwt');
      if (!token) return;
      const res = await fetch(`${API_BASE}/api/pull`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ box_id: box.id, qty: smokeQty }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Error', data.error || 'Failed to pull cigar');
        return;
      }
      setSmokeModalVisible(false);
      setSmokeQty(1);
      setBox((prev) => prev ? { ...prev, current_qty: data.remaining } : prev);
    } catch {
      Alert.alert('Error', 'Network error — try again');
    } finally {
      setPulling(false);
    }
  }


  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator color={Colors.gold} />
      </View>
    );
  }

  if (error || !box) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{error || 'Box not found'}</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const smoked = box.starting_qty - box.current_qty;
  const pct = box.starting_qty > 0 ? Math.round((box.current_qty / box.starting_qty) * 100) : 0;
  const displayName = box.line || box.marca;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* Nav bar */}
      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.navBack}>
          <IconChevronLeft size={20} color={Colors.gold} strokeWidth={2} />
          <Text style={styles.navBackText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>Box Detail</Text>
        <TouchableOpacity
          style={styles.navEdit}
          onPress={() => router.push(`/boxes/${box.id}/edit` as any)}
        >
          <IconEdit size={18} color={Colors.gold} strokeWidth={1.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >

        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroBand}>
            <Text style={styles.heroBandName} numberOfLines={1}>{displayName.toUpperCase()}</Text>
            <Text style={styles.heroBandSub}>
              {[box.marca, box.country_of_origin].filter(Boolean).join(' · ').toUpperCase()}
            </Text>
          </View>
          <TouchableOpacity style={styles.heroAddPhoto} onPress={() => console.log('TODO: add photo')}>
            <Text style={styles.heroAddPhotoText}>+ Add photo</Text>
          </TouchableOpacity>
        </View>

        {/* Identity */}
        <View style={styles.identity}>
          <Text style={styles.marca}>{box.marca.toUpperCase()}{box.country_of_origin ? ` · ${box.country_of_origin.toUpperCase()}` : ''}</Text>
          <Text style={styles.name}>{displayName}</Text>
          {box.vitola ? <Text style={styles.vitola}>{box.vitola}</Text> : null}

          <View style={styles.pillRow}>
            {box.box_match_count > 1 && (
              <View style={styles.pillBoxOf}>
                <View style={styles.pillDot} />
                <Text style={styles.pillBoxOfText}>{box.box_match_count} boxes</Text>
              </View>
            )}
            {box.vintage_year ? (
              <View style={styles.pillVintage}>
                <Text style={styles.pillVintageText}>{box.vintage_year} vintage</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Dot grid */}
        <View style={styles.section}>
          <View style={styles.divider} />
          <DotGrid total={box.starting_qty} remaining={box.current_qty} />
          <StatRow remaining={box.current_qty} smoked={smoked} pct={pct} />
        </View>

        {/* Action buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.btnSmoke}
            onPress={() => { setSmokeQty(1); setSmokeModalVisible(true); }}
          >
            <IconSmoking size={18} color={Colors.inkInverse} strokeWidth={1.5} />
            <Text style={styles.btnSmokeText}>Smoke</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.btnMove}
            onPress={() => console.log('TODO: move box', box.id)}
          >
            <IconArrowsExchange size={18} color={Colors.ink} strokeWidth={1.5} />
            <Text style={styles.btnMoveText}>Move box</Text>
          </TouchableOpacity>
        </View>

        {/* Details card */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>DETAILS</Text>
          <View style={styles.metaGrid}>
            <MetaField label="WRAPPER" value={box.wrapper} />
            <MetaField label="BINDER" value={box.binder} />
            <MetaField label="FILLER" value={box.filler} />
            <MetaField label="ORIGIN" value={box.country_of_origin} />
            <MetaField label="BOX CODE" value={box.box_code} />
            <MetaField label="VINTAGE" value={box.vintage_year?.toString()} />
          </View>
        </View>

        {/* Purchase card */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>PURCHASE</Text>
          <View style={styles.metaGrid}>
            <MetaField label="VENDOR" value={box.vendor} />
            <MetaField label="DATE" value={box.purchase_date ? new Date(box.purchase_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : null} />
            <MetaField
              label="BOX PRICE"
              value={box.purchase_price != null ? `$${Number(box.purchase_price).toFixed(2)}` : null}
            />
            <MetaField
              label="PER CIGAR"
              value={box.per_cigar_cost != null ? `$${box.per_cigar_cost.toFixed(2)}` : null}
            />
          </View>
          {box.value_remaining != null && (
            <View style={styles.valueRemaining}>
              <Text style={styles.valueRemainingLbl}>VALUE REMAINING</Text>
              <Text style={styles.valueRemainingVal}>${box.value_remaining.toFixed(2)}</Text>
            </View>
          )}
        </View>

        {/* Smoke log */}
        {smokeEvents.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>SMOKE LOG · {smoked} SMOKED</Text>
            {smokeEvents.map((e) => <SmokeRow key={e.id} event={e} />)}
            {smoked > smokeEvents.length && (
              <TouchableOpacity
                style={styles.seeAll}
                onPress={() => console.log('TODO: navigate to full smoke log')}
              >
                <Text style={styles.seeAllText}>See all {smoked} smokes ›</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

      </ScrollView>

      {/* Decrement modal */}
      <Modal
        visible={smokeModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSmokeModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setSmokeModalVisible(false)}
          />
          <View style={styles.modalSheet}>
            {/* Handle */}
            <View style={styles.modalHandle} />

            {/* Header */}
            <Text style={styles.modalMarca}>
              {box ? [box.marca, box.line].filter(Boolean).join(' ') : ''}
            </Text>
            <Text style={styles.modalTitle}>How many?</Text>

            {/* Counter */}
            <View style={styles.counter}>
              <TouchableOpacity
                style={[styles.counterBtn, smokeQty <= 1 && styles.counterBtnDisabled]}
                onPress={() => setSmokeQty((q) => Math.max(1, q - 1))}
                disabled={smokeQty <= 1}
              >
                <IconMinus size={18} color={smokeQty <= 1 ? Colors.ink3 : Colors.ink} strokeWidth={2} />
              </TouchableOpacity>
              <Text style={styles.counterVal}>{smokeQty}</Text>
              <TouchableOpacity
                style={[styles.counterBtn, box && smokeQty >= box.current_qty && styles.counterBtnDisabled]}
                onPress={() => setSmokeQty((q) => box ? Math.min(box.current_qty, q + 1) : q)}
                disabled={box ? smokeQty >= box.current_qty : true}
              >
                <IconPlus size={18} color={box && smokeQty >= box.current_qty ? Colors.ink3 : Colors.ink} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            {/* Before / after */}
            {box && (
              <Text style={styles.modalPreview}>
                {box.current_qty} → {box.current_qty - smokeQty} remaining
              </Text>
            )}

            {/* Confirm */}
            <TouchableOpacity
              style={[styles.modalConfirm, pulling && styles.btnDisabledModal]}
              onPress={handlePull}
              disabled={pulling}
              activeOpacity={0.85}
            >
              {pulling ? (
                <ActivityIndicator color={Colors.inkInverse} size="small" />
              ) : (
                <Text style={styles.modalConfirmText}>
                  Smoke {smokeQty === 1 ? '1 cigar' : `${smokeQty} cigars`}
                </Text>
              )}
            </TouchableOpacity>

            {/* Cancel */}
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setSmokeModalVisible(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
    height: 160,
    backgroundColor: Colors.bgDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBand: {
    backgroundColor: 'rgba(245,242,238,0.06)',
    borderWidth: 0.5,
    borderColor: 'rgba(245,242,238,0.12)',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: 'center',
  },
  heroBandName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.inkInverse,
    letterSpacing: -0.2,
  },
  heroBandSub: {
    fontSize: 9,
    color: 'rgba(245,242,238,0.5)',
    letterSpacing: 1,
    marginTop: 2,
  },
  heroAddPhoto: {
    position: 'absolute',
    bottom: 10,
    right: 14,
  },
  heroAddPhotoText: {
    fontSize: 10,
    color: 'rgba(245,242,238,0.35)',
    letterSpacing: 0.5,
  },

  // Identity
  identity: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  marca: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.ink3,
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  vitola: {
    fontSize: 13,
    color: Colors.ink2,
    marginBottom: 10,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  pillBoxOf: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(26,23,20,0.05)',
    borderWidth: 0.5,
    borderColor: Colors.border2,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.gold,
  },
  pillBoxOfText: {
    fontSize: 10,
    fontWeight: '500',
    color: Colors.ink2,
  },
  pillVintage: {
    backgroundColor: Colors.goldDim,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillVintageText: {
    fontSize: 10,
    fontWeight: '500',
    color: Colors.gold,
  },

  // Dot grid
  section: {
    paddingHorizontal: 16,
  },
  divider: {
    height: 0.5,
    backgroundColor: Colors.border2,
    marginBottom: 12,
  },
  dotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  dot: {
    width: 13,
    height: 13,
    borderRadius: 7,
  },
  dotActive: {
    backgroundColor: Colors.gold,
  },
  dotSmoked: {
    backgroundColor: 'rgba(26,23,20,0.12)',
  },

  // Stat row
  statRow: {
    flexDirection: 'row',
    borderTopWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: Colors.border2,
    marginBottom: 14,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  statCellBorder: {
    borderLeftWidth: 0.5,
    borderLeftColor: Colors.border2,
  },
  statVal: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 24,
    marginBottom: 2,
  },
  statLbl: {
    fontSize: 8,
    color: Colors.ink3,
    letterSpacing: 0.5,
    fontWeight: '500',
  },

  // Actions
  actions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  btnSmoke: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.bgDark,
    borderRadius: 12,
    paddingVertical: 14,
  },
  btnSmokeText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkInverse,
  },
  btnMove: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(26,23,20,0.06)',
    borderRadius: 12,
    paddingVertical: 14,
  },
  btnMoveText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },

  // Cards
  card: {
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border,
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 14,
  },
  cardLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.ink3,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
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
  valueRemaining: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: Colors.border,
  },
  valueRemainingLbl: {
    fontSize: 8,
    color: Colors.ink3,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  valueRemainingVal: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.gold,
    letterSpacing: -0.3,
  },

  // Smoke log
  smokeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  smokeRowLeft: {
    flex: 1,
    marginRight: 8,
  },
  smokeName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.ink,
  },
  smokeSub: {
    fontSize: 10,
    color: Colors.ink3,
    marginTop: 1,
  },
  smokeRating: {
    backgroundColor: Colors.goldDim,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  smokeRatingText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.gold,
  },
  seeAll: {
    alignItems: 'center',
    paddingTop: 8,
  },
  seeAllText: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.gold,
  },

  // Decrement modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26,23,20,0.45)',
  },
  modalSheet: {
    backgroundColor: Colors.bgCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 24,
    paddingBottom: 48,
    paddingTop: 12,
    alignItems: 'center',
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border2,
    marginBottom: 20,
  },
  modalMarca: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.ink3,
    letterSpacing: 0.6,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.5,
    marginBottom: 28,
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28,
    marginBottom: 16,
  },
  counterBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.bg2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterBtnDisabled: {
    opacity: 0.35,
  },
  counterVal: {
    fontSize: 52,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -2,
    minWidth: 64,
    textAlign: 'center',
    lineHeight: 60,
  },
  modalPreview: {
    fontSize: 13,
    color: Colors.ink3,
    marginBottom: 28,
  },
  modalConfirm: {
    width: '100%',
    backgroundColor: Colors.ink,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  btnDisabledModal: {
    opacity: 0.5,
  },
  modalConfirmText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.inkInverse,
    letterSpacing: -0.2,
  },
  modalCancel: {
    paddingVertical: 10,
  },
  modalCancelText: {
    fontSize: 14,
    color: Colors.ink3,
    fontWeight: '500',
  },
});
