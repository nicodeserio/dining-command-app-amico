import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, qrUrl } from "@/src/api";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { Button, useT } from "@/src/ui";

export default function QRScreen() {
  const router = useRouter();
  const tt = useT();
  const [settings, setSettings] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await api.getSettings();
      setSettings(s);
      setLoading(false);
    })();
  }, []);

  if (loading || !settings) {
    return <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>;
  }

  const fallback = (process.env.EXPO_PUBLIC_BACKEND_URL || "").replace(/\/$/, "");
  const target = settings.guest_app_url || fallback;
  const png = qrUrl(target);

  const copy = async () => {
    await Clipboard.setStringAsync(target);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tt("qr_code")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: SPACING.lg, alignItems: "center" }}>
        <Text style={styles.intro}>{tt("print_qr")}</Text>

        <View style={styles.card} testID="qr-card">
          <Image source={{ uri: png }} style={styles.qrImage} contentFit="contain" />
          <Text style={styles.hotelName}>{settings.hotel_name}</Text>
          <Text style={styles.scanLabel}>{tt("scan_qr")}</Text>
        </View>

        <View style={styles.urlBox}>
          <Text style={styles.urlLabel}>URL</Text>
          <Text style={styles.urlValue} testID="qr-url" numberOfLines={2}>{target}</Text>
          <View style={{ marginTop: SPACING.sm, flexDirection: "row", gap: SPACING.sm }}>
            <View style={{ flex: 1 }}>
              <Button testID="copy-url-btn" label={copied ? tt("copied") : tt("copy_url")} onPress={copy} variant="secondary" fullWidth />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", padding: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: FONTS.heading, fontSize: 18, fontWeight: "700", color: COLORS.textMain },
  intro: { color: COLORS.textMuted, textAlign: "center", marginBottom: SPACING.md },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 3,
  },
  qrImage: { width: 240, height: 240, backgroundColor: "#fff" },
  hotelName: { fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.primary, marginTop: SPACING.md },
  scanLabel: { color: COLORS.textMuted, fontSize: 12, marginTop: 4, textAlign: "center" },
  urlBox: { marginTop: SPACING.lg, alignSelf: "stretch", padding: SPACING.md, borderRadius: RADII.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  urlLabel: { fontSize: 11, fontWeight: "700", color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: 1 },
  urlValue: { fontSize: 12, color: COLORS.textMain, marginTop: 4 },
});
