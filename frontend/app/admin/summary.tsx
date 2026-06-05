import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import { Button } from "@/src/ui";

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function DailySummary() {
  const router = useRouter();
  const [date, setDate] = useState(todayISO());
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setErr(null);
    setLoading(true);
    try {
      const s = await api.dailySummary(date);
      setSummary(s);
    } catch (e: any) {
      setErr(e?.message || "Errore");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Riepilogo del giorno</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.toolbar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Data</Text>
          <TextInput
            testID="summary-date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            style={styles.input}
            placeholderTextColor={COLORS.textMuted}
          />
        </View>
        <View style={{ width: 130, marginLeft: SPACING.sm, alignSelf: "flex-end" }}>
          <Button testID="summary-load-btn" label="Calcola" onPress={load} loading={loading} fullWidth />
        </View>
        <View style={{ width: 130, marginLeft: SPACING.sm, alignSelf: "flex-end" }}>
          <Button
            testID="summary-print-kitchen-btn"
            label="🖨 In cucina"
            onPress={async () => {
              try {
                await api.printSummary(date);
                alert("Riepilogo inviato in stampa.");
              } catch (e: any) {
                alert("Errore: " + String(e?.message || e));
              }
            }}
            fullWidth
          />
        </View>
        <View style={{ width: 110, marginLeft: SPACING.sm, alignSelf: "flex-end" }}>
          <Button
            testID="summary-print-btn"
            label="Stampa PC"
            variant="secondary"
            onPress={() => {
              if (Platform.OS === "web") {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (globalThis as any).window?.print?.();
              }
            }}
            fullWidth
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: 80 }}>
        {err ? <Text style={styles.err}>{err}</Text> : null}

        {loading && !summary ? (
          <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>
        ) : null}

        {summary ? (
          <View testID="summary-content">
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{summary.total_orders}</Text>
                <Text style={styles.statLabel}>Comande</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{summary.total_dishes}</Text>
                <Text style={styles.statLabel}>Piatti totali</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{summary.sides_total.INS}</Text>
                <Text style={styles.statLabel}>+ INS</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{summary.sides_total.CONT}</Text>
                <Text style={styles.statLabel}>+ CONT</Text>
              </View>
            </View>

            {summary.sections.length === 0 ? (
              <Text style={styles.empty}>Nessuna comanda per questa data</Text>
            ) : null}

            {summary.sections.map((sec: any) => (
              <View key={sec.key} style={styles.section} testID={`section-${sec.key}`}>
                <Text style={styles.sectionTitle}>{sec.label.toUpperCase()}</Text>
                {sec.items.map((it: any) => (
                  <View key={it.name} style={styles.row}>
                    <Text style={styles.rowName}>{it.name}</Text>
                    <View style={styles.rowRight}>
                      {it.ins > 0 ? <Text style={styles.sideTag}>+ INS × {it.ins}</Text> : null}
                      {it.cont > 0 ? <Text style={styles.sideTag}>+ CONT × {it.cont}</Text> : null}
                      <Text style={styles.rowQty}>× {it.quantity}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: "row", alignItems: "center", padding: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: FONTS.heading, fontSize: 18, fontWeight: "700", color: COLORS.textMain },
  toolbar: { flexDirection: "row", paddingHorizontal: SPACING.md, paddingTop: SPACING.md },
  label: { fontSize: 11, color: COLORS.textMuted, fontWeight: "700", textTransform: "uppercase", marginBottom: 4 },
  input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADII.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: 14, color: COLORS.textMain },
  err: { color: COLORS.error, marginBottom: SPACING.sm, textAlign: "center", fontWeight: "600" },
  center: { alignItems: "center", justifyContent: "center", paddingVertical: SPACING.xl },
  empty: { textAlign: "center", color: COLORS.textMuted, marginTop: SPACING.xl },
  statsRow: { flexDirection: "row", gap: SPACING.sm, marginBottom: SPACING.md },
  statBox: { flex: 1, alignItems: "center", padding: SPACING.md, borderRadius: RADII.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  statValue: { fontFamily: FONTS.heading, fontSize: 24, fontWeight: "700", color: COLORS.primary },
  statLabel: { fontSize: 11, color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 2 },
  section: { backgroundColor: COLORS.surface, borderRadius: RADII.lg, borderWidth: 1, borderColor: COLORS.border, padding: SPACING.md, marginBottom: SPACING.md },
  sectionTitle: { fontSize: 12, fontWeight: "800", color: COLORS.primary, letterSpacing: 1, marginBottom: SPACING.sm },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowName: { flex: 1, fontSize: 15, color: COLORS.textMain },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  sideTag: { fontSize: 11, color: COLORS.secondary, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: COLORS.secondaryLight },
  rowQty: { fontSize: 18, fontWeight: "700", color: COLORS.primary, minWidth: 40, textAlign: "right" },
});
