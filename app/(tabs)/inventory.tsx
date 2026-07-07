import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, TextInput, ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  IconSearch, IconX, IconChevronRight, IconFilter,
} from '@tabler/icons-react-native';
import { useApi } from '@/hooks/useApi';
import { Colors } from '@/constants/colors';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Box {
  id: number;
  marca: string;
  line: string | null;
  vitola: string | null;
  wrapper: string | null;
  current_qty: number;
  starting_qty: number;
  humidor_id: number | null;
}

interface Humidor {
  id: number;
  name: string;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function FilterPill({
  label,
  active,
  onPress,
  onClear,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  onClear?: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.pill, active && styles.pillActive]}
      onPress={active && onClear ? onClear : onPress}
      activeOpacity={0.75}
    >
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
      {active && onClear && (
        <IconX size={10} color={Colors.gold} strokeWidth={2.5} />
      )}
    </TouchableOpacity>
  );
}

function BoxRow({
  box,
  humidorName,
  onPress,
}: {
  box: Box;
  humidorName: string | null;
  onPress: () => void;
}) {
  const displayName = box.line || box.marca;
  const sub = [box.vitola, box.wrapper, humidorName].filter(Boolean).join(' · ');
  const pct = box.starting_qty > 0
    ? Math.round((box.current_qty / box.starting_qty) * 100)
    : 0;

  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowLeft}>
        <Text style={styles.rowMarca}>{box.marca.toUpperCase()}</Text>
        <Text style={styles.rowName} numberOfLines={1}>{displayName}</Text>
        {sub ? <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      <View style={styles.rowRight}>
        <Text style={styles.rowQty}>{box.current_qty}</Text>
        <Text style={styles.rowQtyLbl}>of {box.starting_qty}</Text>
        <View style={[styles.rowPctBadge, pct < 25 && styles.rowPctBadgeLow]}>
          <Text style={[styles.rowPctText, pct < 25 && styles.rowPctTextLow]}>{pct}%</Text>
        </View>
        <IconChevronRight size={12} color={Colors.ink3} strokeWidth={2} />
      </View>
    </TouchableOpacity>
  );
}

function PickerSheet({
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  title: string;
  options: string[];
  selected: string | null;
  onSelect: (v: string | null) => void;
  onClose: () => void;
}) {
  return (
    <View style={styles.pickerOverlay}>
      <TouchableOpacity style={styles.pickerBackdrop} onPress={onClose} activeOpacity={1} />
      <View style={styles.pickerSheet}>
        <View style={styles.pickerHeader}>
          <Text style={styles.pickerTitle}>{title}</Text>
          <TouchableOpacity onPress={onClose}>
            <IconX size={16} color={Colors.ink2} strokeWidth={2} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.pickerOption, !selected && styles.pickerOptionActive]}
          onPress={() => { onSelect(null); onClose(); }}
        >
          <Text style={[styles.pickerOptionText, !selected && styles.pickerOptionTextActive]}>
            All
          </Text>
        </TouchableOpacity>
        {options.map((opt) => (
          <TouchableOpacity
            key={opt}
            style={[styles.pickerOption, selected === opt && styles.pickerOptionActive]}
            onPress={() => { onSelect(opt); onClose(); }}
          >
            <Text style={[styles.pickerOptionText, selected === opt && styles.pickerOptionTextActive]}>
              {opt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function InventoryScreen() {
  const { apiFetch } = useApi();
  const router = useRouter();

  const [boxes, setBoxes] = useState<Box[]>([]);
  const [humidors, setHumidors] = useState<Humidor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [filterHumidor, setFilterHumidor] = useState<string | null>(null);
  const [filterWrapper, setFilterWrapper] = useState<string | null>(null);
  const [filterVitola, setFilterVitola] = useState<string | null>(null);
  const [activePicker, setActivePicker] = useState<'humidor' | 'wrapper' | 'vitola' | null>(null);

  const humidorMap = useMemo(() => {
    const m: Record<number, string> = {};
    humidors.forEach((h) => { m[h.id] = h.name; });
    return m;
  }, [humidors]);

  const load = useCallback(async () => {
    try {
      const [boxRes, humRes] = await Promise.all([
        apiFetch('/api/boxes'),
        apiFetch('/api/humidors'),
      ]);
      if (!boxRes || !humRes) return;
      const boxData = await boxRes.json();
      const humData = await humRes.json();
      setBoxes(Array.isArray(boxData) ? boxData : []);
      setHumidors(Array.isArray(humData) ? humData : humData.humidors || []);
      setError('');
    } catch {
      setError('Failed to load inventory');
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

  // ── Derived filter options ─────────────────────────────────────────────────

  const wrapperOptions = useMemo(() =>
    [...new Set(boxes.map((b) => b.wrapper).filter(Boolean) as string[])].sort(),
    [boxes]
  );

  const vitolaOptions = useMemo(() =>
    [...new Set(boxes.map((b) => b.vitola).filter(Boolean) as string[])].sort(),
    [boxes]
  );

  const humidorOptions = useMemo(() =>
    humidors.map((h) => h.name).sort(),
    [humidors]
  );

  // ── Filtered list ──────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return boxes.filter((b) => {
      if (q) {
        const haystack = [b.marca, b.line, b.vitola].filter(Boolean).join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (filterHumidor) {
        const name = b.humidor_id ? humidorMap[b.humidor_id] : null;
        if (name !== filterHumidor) return false;
      }
      if (filterWrapper && b.wrapper !== filterWrapper) return false;
      if (filterVitola && b.vitola !== filterVitola) return false;
      return true;
    });
  }, [boxes, search, filterHumidor, filterWrapper, filterVitola, humidorMap]);

  const activeFilterCount = [filterHumidor, filterWrapper, filterVitola].filter(Boolean).length;

  // ── Render ─────────────────────────────────────────────────────────────────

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

      {/* Nav */}
      <View style={styles.navbar}>
        <Text style={styles.navTitle}>Inventory</Text>
        {activeFilterCount > 0 && (
          <View style={styles.filterBadge}>
            <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
          </View>
        )}
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <IconSearch size={14} color={Colors.ink3} strokeWidth={2} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search marca, line, vitola…"
          placeholderTextColor={Colors.ink3}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      </View>

      {/* Filter pills */}
      <View style={styles.pills}>
        <FilterPill
          label={filterHumidor ?? 'Humidor'}
          active={!!filterHumidor}
          onPress={() => setActivePicker('humidor')}
          onClear={() => setFilterHumidor(null)}
        />
        <FilterPill
          label={filterWrapper ?? 'Wrapper'}
          active={!!filterWrapper}
          onPress={() => setActivePicker('wrapper')}
          onClear={() => setFilterWrapper(null)}
        />
        <FilterPill
          label={filterVitola ?? 'Vitola'}
          active={!!filterVitola}
          onPress={() => setActivePicker('vitola')}
          onClear={() => setFilterVitola(null)}
        />
      </View>

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={(b) => String(b.id)}
        renderItem={({ item }) => (
          <BoxRow
            box={item}
            humidorName={item.humidor_id ? humidorMap[item.humidor_id] ?? null : null}
            onPress={() => router.push(`/boxes/${item.id}` as any)}
          />
        )}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.gold} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {search || activeFilterCount > 0 ? 'No matches' : 'No boxes yet'}
            </Text>
            <Text style={styles.emptySub}>
              {search || activeFilterCount > 0
                ? 'Try adjusting your search or filters'
                : 'Scan a box to add it to your inventory'}
            </Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={filtered.length === 0 ? { flex: 1 } : { paddingBottom: 32 }}
      />

      {/* Filter picker */}
      {activePicker === 'humidor' && (
        <PickerSheet
          title="Humidor"
          options={humidorOptions}
          selected={filterHumidor}
          onSelect={setFilterHumidor}
          onClose={() => setActivePicker(null)}
        />
      )}
      {activePicker === 'wrapper' && (
        <PickerSheet
          title="Wrapper"
          options={wrapperOptions}
          selected={filterWrapper}
          onSelect={setFilterWrapper}
          onClose={() => setActivePicker(null)}
        />
      )}
      {activePicker === 'vitola' && (
        <PickerSheet
          title="Vitola"
          options={vitolaOptions}
          selected={filterVitola}
          onSelect={setFilterVitola}
          onClose={() => setActivePicker(null)}
        />
      )}

    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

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

  // Nav
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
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
    flex: 1,
  },
  filterBadge: {
    backgroundColor: Colors.gold,
    borderRadius: 10,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.inkInverse,
  },

  // Search
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border2,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.ink,
  },

  // Pills
  pills: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border2,
  },
  pillActive: {
    backgroundColor: Colors.goldDim,
    borderColor: Colors.goldBorder,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.ink2,
  },
  pillTextActive: {
    color: Colors.gold,
    fontWeight: '600',
  },

  // Rows
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.bg,
  },
  rowLeft: {
    flex: 1,
    marginRight: 12,
  },
  rowMarca: {
    fontSize: 8,
    fontWeight: '600',
    color: Colors.ink3,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  rowName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  rowSub: {
    fontSize: 11,
    color: Colors.ink3,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  rowQty: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.gold,
    letterSpacing: -0.5,
    lineHeight: 20,
  },
  rowQtyLbl: {
    fontSize: 9,
    color: Colors.ink3,
  },
  rowPctBadge: {
    backgroundColor: Colors.goldDim,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginTop: 2,
  },
  rowPctBadgeLow: {
    backgroundColor: Colors.warnDim,
  },
  rowPctText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.gold,
  },
  rowPctTextLow: {
    color: Colors.warn,
  },
  separator: {
    height: 0.5,
    backgroundColor: Colors.border,
    marginLeft: 16,
  },

  // Empty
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

  // Picker
  pickerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  pickerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26,23,20,0.35)',
  },
  pickerSheet: {
    backgroundColor: Colors.bgCard,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 40,
    paddingTop: 4,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  pickerOption: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  pickerOptionActive: {
    backgroundColor: Colors.goldDim,
  },
  pickerOptionText: {
    fontSize: 15,
    color: Colors.ink2,
  },
  pickerOptionTextActive: {
    color: Colors.gold,
    fontWeight: '600',
  },
});
