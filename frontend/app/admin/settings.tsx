import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { Button, Field, useT } from "@/src/ui";

export default function SettingsScreen() {
  const router = useRouter();
  const tt = useT();
  const [hotelName, setHotelName] = useState("");
  const [printerEmail, setPrinterEmail] = useState("");
  const [guestUrl, setGuestUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await api.getSettings();
      setHotelName(s?.hotel_name || "");
      setPrinterEmail(s?.printer_email || "");
      setGuestUrl(s?.guest_app_url || "");
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api.updateSettings({ hotel_name: hotelName, printer_email: printerEmail, guest_app_url: guestUrl });
      setSavedTick(true);
      setTimeout(() => setSavedTick(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tt("settings")}</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.md }} keyboardShouldPersistTaps="handled">
          <Field label={tt("hotel_name")}>
            <TextInput
              testID="setting-hotel"
              style={styles.input}
              value={hotelName}
              onChangeText={setHotelName}
              placeholderTextColor={COLORS.textMuted}
            />
          </Field>
          <Field label={tt("printer_email")}>
            <TextInput
              testID="setting-printer"
              style={styles.input}
              value={printerEmail}
              onChangeText={setPrinterEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="stampante@hotel.it"
              placeholderTextColor={COLORS.textMuted}
            />
          </Field>
          <Field label={tt("guest_app_url")}>
            <TextInput
              testID="setting-url"
              style={styles.input}
              value={guestUrl}
              onChangeText={setGuestUrl}
              autoCapitalize="none"
              placeholder="https://…"
              placeholderTextColor={COLORS.textMuted}
            />
          </Field>
          <View style={{ marginTop: SPACING.md }}>
            <Button testID="save-settings-btn" label={savedTick ? tt("saved") : tt("save")} onPress={save} loading={saving} fullWidth />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", padding: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: FONTS.heading, fontSize: 18, fontWeight: "700", color: COLORS.textMain },
  input: {
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: RADII.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: 14, color: COLORS.textMain,
  },
});
