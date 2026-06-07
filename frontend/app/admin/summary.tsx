import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { DateField, todayISO } from "@/src/components/DateField";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { Button } from "@/src/ui";

type RoomsStatus = {
  ordered: string[];
  missing: string[];
  unknown: string[];
  ordered_count: number;
  missing_count: number;
  unknown_count: number;
  total_rooms: number;
  total_orders: number;
};

export default function DailySummary() {
  const router = useRouter();
  const [date, setDate] = useState(todayISO());
  const [summary, setSummary] = useState<any | null>(null);
  const [status, setStatus] = useState<RoomsStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setErr(null);
    setLoading(true);
    try {
      const [s, st] = await Promise.all([
        api.dailySummary(date),
        api.roomsStatus(date).catch(() => null),
      ]);
      setSummary(s);
      setStatus(st as RoomsStatus | null);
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
          <DateField testID="summary-date" value={date} onChange={setDate} label="Data" />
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

        {/* Banner camere (sostituisce le 4 card precedenti) */}
        {status ? <RoomsStatusBanner status={status} /> : null}

        {summary ? (
          <View testID="summary-content">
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

/* ---------- Rooms status banner ---------- */
function RoomsStatusBanner({ status }: { status: RoomsStatus }) {
  return (
    <View style={banner.wrap}>
      <View style={banner.summaryRow}>
        <View style={[banner.pillBase, banner.pillOk]}>
          <Ionicons name="checkmark-circle" size={14} color="#fff" />
          <Text style={banner.pillTxt}>Ordinato: {status.ordered_count}</Text>
        </View>
        <View style={[banner.pillBase, banner.pillMiss]}>
          <Ionicons name="close-circle" size={14} color="#fff" />
          <Text style={banner.pillTxt}>Mancano: {status.missing_count}</Text>
        </View>
        {status.unknown_count > 0 ? (
          <View style={[banner.pillBase, banner.pillWarn]}>
            <Ionicons name="warning" size={14} color="#fff" />
            <Text style={banner.pillTxt}>Sconosciute: {status.unknown_count}</Text>
          </View>
        ) : null}
      </View>

      <Text style={banner.sectionTitle}>✅ Hanno ordinato ({status.ordered_count})</Text>
      <View style={banner.chipsWrap}>
        {status.ordered.length === 0 ? (
          <Text style={banner.emptyTxt}>—</Text>
        ) : (
          status.ordered.map((r) => (
            <View key={`o-${r}`} style={banner.chipOrdered}>
              <Text style={banner.chipTxtOrdered}>{r}</Text>
            </View>
          ))
        )}
      </View>

      <Text style={[banner.sectionTitle, { marginTop: SPACING.sm }]}>❌ Non hanno ordinato ({status.missing_count})</Text>
      <View style={banner.chipsWrap}>
        {status.missing.length === 0 ? (
          <Text style={banner.emptyTxt}>—</Text>
        ) : (
          status.missing.map((r) => (
            <View key={`m-${r}`} style={banner.chipMissing}>
              <Text style={banner.chipTxtMissing}>{r}</Text>
            </View>
          ))
        )}
      </View>

      {status.unknown.length > 0 ? (
        <>
          <Text style={[banner.sectionTitle, { marginTop: SPACING.sm, color: COLORS.warning }]}>
            ⚠️ Camere sconosciute ({status.unknown_count})
          </Text>
          <View style={banner.chipsWrap}>
            {status.unknown.map((r, idx) => (
              <View key={`u-${idx}`} style={banner.chipUnknown}>
                <Ionicons name="warning" size={12} color={COLORS.warning} />
                <Text style={banner.chipTxtUnknown}>{r}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

const banner = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  summaryRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: SPACING.sm },
  pillBase: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  pillOk: { backgroundColor: "#16a34a" },
  pillMiss: { backgroundColor: "#dc2626" },
  pillWarn: { backgroundColor: "#d97706" },
  pillTxt: { color: "#fff", fontWeight: "800", fontSize: 12 },
  sectionTitle: { fontSize: 12, fontWeight: "800", color: COLORS.textMain, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.4 },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chipOrdered: { backgroundColor: "#dcfce7", borderWidth: 1, borderColor: "#86efac", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  chipTxtOrdered: { color: "#166534", fontWeight: "700", fontSize: 13 },
  chipMissing: { backgroundColor: "#fee2e2", borderWidth: 1, borderColor: "#fca5a5", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  chipTxtMissing: { color: "#991b1b", fontWeight: "700", fontSize: 13 },
  chipUnknown: { backgroundColor: "#fef3c7", borderWidth: 1, borderColor: "#fcd34d", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, flexDirection: "row", alignItems: "center", gap: 4 },
  chipTxtUnknown: { color: "#92400e", fontWeight: "700", fontSize: 13 },
  emptyTxt: { color: COLORS.textMuted, fontSize: 13, fontStyle: "italic" },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: "row", alignItems: "center", padding: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: FONTS.heading, fontSize: 18, fontWeight: "700", color: COLORS.textMain },
  toolbar: { flexDirection: "row", paddingHorizontal: SPACING.md, paddingTop: SPACING.md },
  err: { color: COLORS.error, marginBottom: SPACING.sm, textAlign: "center", fontWeight: "600" },
  center: { alignItems: "center", justifyContent: "center", paddingVertical: SPACING.xl },
  empty: { textAlign: "center", color: COLORS.textMuted, marginTop: SPACING.xl },
  section: { backgroundColor: COLORS.surface, borderRadius: RADII.lg, borderWidth: 1, borderColor: COLORS.border, padding: SPACING.md, marginBottom: SPACING.md },
  sectionTitle: { fontSize: 12, fontWeight: "800", color: COLORS.primary, letterSpacing: 1, marginBottom: SPACING.sm },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowName: { flex: 1, fontSize: 15, color: COLORS.textMain },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  sideTag: { fontSize: 11, color: COLORS.secondary, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: COLORS.secondaryLight },
  rowQty: { fontSize: 18, fontWeight: "700", color: COLORS.primary, minWidth: 40, textAlign: "right" },
});
