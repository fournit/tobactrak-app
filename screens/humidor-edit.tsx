import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { IconChevronLeft } from '@tabler/icons-react-native';
import { Colors } from '@/constants/colors';

const API_BASE = 'https://app.tobactrak.com';

interface FormField {
  label: string;
  key: string;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  autoCapitalize?: 'none' | 'words' | 'sentences';
  hint?: string;
}

const FIELDS: FormField[] = [
  { label: 'NAME', key: 'name', placeholder: 'e.g. Main Humidor', autoCapitalize: 'words' },
  { label: 'TYPE', key: 'type', placeholder: 'e.g. Desktop, Cabinet, Tupperdor', autoCapitalize: 'words' },
  { label: 'CAPACITY', key: 'capacity', placeholder: 'e.g. 100', keyboardType: 'numeric', hint: 'cigars' },
  { label: 'LOCATION', key: 'location_note', placeholder: 'e.g. Office, Basement', autoCapitalize: 'sentences' },
];

const SETPOINT_FIELDS: FormField[] = [
  { label: 'TEMP SETPOINT', key: 'temp_setpoint', placeholder: 'e.g. 70', keyboardType: 'decimal-pad', hint: '°F' },
  { label: 'HUMIDITY SETPOINT', key: 'humidity_setpoint', placeholder: 'e.g. 70', keyboardType: 'decimal-pad', hint: '%RH' },
];

export default function HumidorEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!id) return;
    loadData();
  }, [id]);

  async function loadData() {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync('tobactrak_jwt');
      if (!token) { router.replace('/login'); return; }

      const res = await fetch(`${API_BASE}/api/humidors/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { setError('Humidor not found'); return; }
      const humidor = await res.json();

      const initial: Record<string, string> = {};
      [...FIELDS, ...SETPOINT_FIELDS].forEach(({ key }) => {
        const val = humidor[key];
        initial[key] = val != null ? String(val) : '';
      });
      setForm(initial);
    } catch {
      setError('Failed to load humidor');
    } finally {
      setLoading(false);
    }
  }

  function setField(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    if (!form.name?.trim()) {
      Alert.alert('Required', 'Name is required');
      return;
    }
    setSaving(true);
    try {
      const token = await SecureStore.getItemAsync('tobactrak_jwt');
      if (!token) return;

      const payload: Record<string, string | number | null> = {};
      FIELDS.forEach(({ key }) => {
        const val = form[key]?.trim();
        if (key === 'capacity') {
          payload[key] = val ? parseInt(val, 10) : null;
        } else {
          payload[key] = val || null;
        }
      });
      SETPOINT_FIELDS.forEach(({ key }) => {
        const val = form[key]?.trim();
        payload[key] = val ? parseFloat(val) : null;
      });

      const res = await fetch(`${API_BASE}/api/humidors/${id}`, {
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
        <Text style={styles.navTitle}>Edit Humidor</Text>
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
        {/* General fields */}
        <View style={styles.section}>
          <Text style={styles.sectionLbl}>GENERAL</Text>
          <View style={styles.card}>
            {FIELDS.map((field, i) => (
              <View key={field.key} style={[styles.fieldRow, i < FIELDS.length - 1 && styles.fieldRowBorder]}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <View style={styles.fieldRight}>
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
                  {field.hint && (
                    <Text style={styles.fieldHint}>{field.hint}</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Setpoints */}
        <View style={styles.section}>
          <Text style={styles.sectionLbl}>SETPOINTS</Text>
          <View style={styles.card}>
            {SETPOINT_FIELDS.map((field, i) => (
              <View key={field.key} style={[styles.fieldRow, i < SETPOINT_FIELDS.length - 1 && styles.fieldRowBorder]}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <View style={styles.fieldRight}>
                  <TextInput
                    style={styles.fieldInput}
                    value={form[field.key] ?? ''}
                    onChangeText={(v) => setField(field.key, v)}
                    placeholder={field.placeholder}
                    placeholderTextColor={Colors.ink3}
                    keyboardType={field.keyboardType ?? 'default'}
                    returnKeyType="next"
                  />
                  {field.hint && (
                    <Text style={styles.fieldHint}>{field.hint}</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>

      </ScrollView>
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
    width: 130,
    flexShrink: 0,
  },
  fieldRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  fieldInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.ink,
    textAlign: 'right',
  },
  fieldHint: {
    fontSize: 11,
    color: Colors.ink3,
    flexShrink: 0,
  },
});
