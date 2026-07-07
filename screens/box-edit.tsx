import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform, Alert, Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { IconChevronLeft, IconX, IconChevronDown } from '@tabler/icons-react-native';
import { Colors } from '@/constants/colors';

const API_BASE = 'https://app.tobactrak.com';

interface Humidor {
  id: number;
  name: string;
}

interface FormField {
  label: string;
  key: string;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  autoCapitalize?: 'none' | 'words' | 'sentences';
}

const FIELDS: FormField[] = [
  { label: 'MARCA', key: 'marca', placeholder: 'e.g. Cohiba', autoCapitalize: 'words' },
  { label: 'LINE', key: 'line', placeholder: 'e.g. 1966 Edición Limitada', autoCapitalize: 'words' },
  { label: 'VITOLA', key: 'vitola', placeholder: 'e.g. Cañonazo Especial', autoCapitalize: 'words' },
  { label: 'WRAPPER', key: 'wrapper', placeholder: 'e.g. Cuban', autoCapitalize: 'words' },
  { label: 'BINDER', key: 'binder', placeholder: 'e.g. Cuban', autoCapitalize: 'words' },
  { label: 'FILLER', key: 'filler', placeholder: 'e.g. Cuban', autoCapitalize: 'words' },
  { label: 'COUNTRY OF ORIGIN', key: 'country_of_origin', placeholder: 'e.g. Cuba', autoCapitalize: 'words' },
  { label: 'VINTAGE YEAR', key: 'vintage_year', placeholder: 'e.g. 2011', keyboardType: 'numeric' },
  { label: 'BOX CODE', key: 'box_code', placeholder: 'Optional', autoCapitalize: 'none' },
  { label: 'VENDOR', key: 'vendor', placeholder: 'e.g. Famous Smoke Shop', autoCapitalize: 'words' },
  { label: 'PURCHASE DATE', key: 'purchase_date', placeholder: 'YYYY-MM-DD', autoCapitalize: 'none' },
  { label: 'PURCHASE PRICE', key: 'purchase_price', placeholder: 'e.g. 299.00', keyboardType: 'decimal-pad' },
  { label: 'STARTING QTY', key: 'starting_qty', placeholder: 'e.g. 25', keyboardType: 'numeric' },
];

function PickerSheet({
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  title: string;
  options: { label: string; value: number | null }[];
  selected: number | null;
  onSelect: (v: number | null) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.pickerOverlay}>
        <TouchableOpacity style={styles.pickerBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <IconX size={16} color={Colors.ink2} strokeWidth={2} />
            </TouchableOpacity>
          </View>
          <ScrollView>
            <TouchableOpacity
              style={[styles.pickerOption, selected === null && styles.pickerOptionActive]}
              onPress={() => { onSelect(null); onClose(); }}
            >
              <Text style={[styles.pickerOptionText, selected === null && styles.pickerOptionTextActive]}>
                None
              </Text>
            </TouchableOpacity>
            {options.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.pickerOption, selected === opt.value && styles.pickerOptionActive]}
                onPress={() => { onSelect(opt.value); onClose(); }}
              >
                <Text style={[styles.pickerOptionText, selected === opt.value && styles.pickerOptionTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default function BoxEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [humidors, setHumidors] = useState<Humidor[]>([]);
  const [humidorPickerVisible, setHumidorPickerVisible] = useState(false);

  const [form, setForm] = useState<Record<string, string>>({});
  const [humidorId, setHumidorId] = useState<number | null>(null);

  useEffect(() => {
    if (!id) return;
    loadData();
  }, [id]);

  async function loadData() {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync('tobactrak_jwt');
      if (!token) { router.replace('/login'); return; }

      const [boxRes, humRes] = await Promise.all([
        fetch(`${API_BASE}/api/boxes/${id}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/humidors`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (!boxRes.ok) { setError('Box not found'); return; }
      const box = await boxRes.json();

      const initial: Record<string, string> = {};
      FIELDS.forEach(({ key }) => {
        const val = box[key];
        initial[key] = val != null ? String(val) : '';
      });
      setForm(initial);
      setHumidorId(box.humidor_id ?? null);

      if (humRes.ok) {
        const humData = await humRes.json();
        setHumidors(Array.isArray(humData) ? humData : humData.humidors || []);
      }
    } catch {
      setError('Failed to load box');
    } finally {
      setLoading(false);
    }
  }

  function setField(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    if (!form.marca?.trim()) {
      Alert.alert('Required', 'Marca is required');
      return;
    }
    setSaving(true);
    try {
      const token = await SecureStore.getItemAsync('tobactrak_jwt');
      if (!token) return;

      const payload: Record<string, string | number | null> = {};
      FIELDS.forEach(({ key, keyboardType }) => {
        const val = form[key]?.trim();
        if (key === 'vintage_year' || key === 'starting_qty') {
          payload[key] = val ? parseInt(val, 10) : null;
        } else if (key === 'purchase_price') {
          payload[key] = val ? parseFloat(val) : null;
        } else {
          payload[key] = val || null;
        }
      });
      payload['humidor_id'] = humidorId;

      const res = await fetch(`${API_BASE}/api/boxes/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        Alert.alert('Error', data.error || 'Failed to save');
        return;
      }
      router.back();
    } catch {
      Alert.alert('Error', 'Network error — try again');
    } finally {
      setSaving(false);
    }
  }

  const selectedHumidorName = humidors.find((h) => h.id === humidorId)?.name ?? null;

  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator color={Colors.gold} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Nav */}
      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.navBack}>
          <IconChevronLeft size={20} color={Colors.gold} strokeWidth={2} />
          <Text style={styles.navBackText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Edit Box</Text>
        <TouchableOpacity
          style={[styles.navSave, saving && styles.navSaveDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator size="small" color={Colors.gold} />
            : <Text style={styles.navSaveText}>Save</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Identity fields */}
        <View style={styles.section}>
          <Text style={styles.sectionLbl}>IDENTITY</Text>
          <View style={styles.card}>
            {FIELDS.slice(0, 8).map((field, i) => (
              <View key={field.key} style={[styles.fieldRow, i < 7 && styles.fieldRowBorder]}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={form[field.key] ?? ''}
                  onChangeText={(v) => setField(field.key, v)}
                  placeholder={field.placeholder}
                  placeholderTextColor={Colors.ink3}
                  keyboardType={field.keyboardType ?? 'default'}
                  autoCapitalize={field.autoCapitalize ?? 'sentences'}
                  returnKeyType="next"
                />
              </View>
            ))}
          </View>
        </View>

        {/* Purchase fields */}
        <View style={styles.section}>
          <Text style={styles.sectionLbl}>PURCHASE</Text>
          <View style={styles.card}>
            {FIELDS.slice(9, 13).map((field, i) => (
              <View key={field.key} style={[styles.fieldRow, i < 3 && styles.fieldRowBorder]}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={form[field.key] ?? ''}
                  onChangeText={(v) => setField(field.key, v)}
                  placeholder={field.placeholder}
                  placeholderTextColor={Colors.ink3}
                  keyboardType={field.keyboardType ?? 'default'}
                  autoCapitalize={field.autoCapitalize ?? 'sentences'}
                  returnKeyType="next"
                />
              </View>
            ))}
          </View>
        </View>

        {/* Humidor assignment */}
        <View style={styles.section}>
          <Text style={styles.sectionLbl}>STORAGE</Text>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.fieldRow}
              onPress={() => setHumidorPickerVisible(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.fieldLabel}>HUMIDOR</Text>
              <View style={styles.pickerTrigger}>
                <Text style={[styles.pickerTriggerText, !selectedHumidorName && styles.pickerTriggerPlaceholder]}>
                  {selectedHumidorName ?? 'None'}
                </Text>
                <IconChevronDown size={14} color={Colors.ink3} strokeWidth={2} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

      </ScrollView>

      {humidorPickerVisible && (
        <PickerSheet
          title="Humidor"
          options={humidors.map((h) => ({ label: h.name, value: h.id }))}
          selected={humidorId}
          onSelect={setHumidorId}
          onClose={() => setHumidorPickerVisible(false)}
        />
      )}
    </KeyboardAvoidingView>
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
  backBtn: { paddingHorizontal: 20, paddingVertical: 10 },
  backBtnText: { fontSize: 14, color: Colors.gold, fontWeight: '500' },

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
    minWidth: 72,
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
  navSave: {
    minWidth: 72,
    alignItems: 'flex-end',
  },
  navSaveDisabled: {
    opacity: 0.5,
  },
  navSaveText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.gold,
  },

  scroll: { flex: 1 },

  section: {
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  sectionLbl: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ink3,
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  card: {
    backgroundColor: Colors.bgCard,
    borderWidth: 0.5,
    borderColor: Colors.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
  },
  fieldRowBorder: {
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  fieldLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.ink3,
    letterSpacing: 0.5,
    width: 110,
    flexShrink: 0,
  },
  fieldInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.ink,
    textAlign: 'right',
  },
  pickerTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  pickerTriggerText: {
    fontSize: 14,
    color: Colors.ink,
  },
  pickerTriggerPlaceholder: {
    color: Colors.ink3,
  },

  // Picker sheet
  pickerOverlay: {
    flex: 1,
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
    maxHeight: '60%',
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
