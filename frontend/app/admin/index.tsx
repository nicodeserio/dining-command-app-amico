import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, clearToken, getToken } from "@/src/api";
import { DateField, todayISO } from "@/src/components/DateField";
import { dayName } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { useT } from "@/src/ui";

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

export default function AdminOrders() {
  const router = useRouter();
  const tt = useT();
  const { lang } = useLang();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [table, setTable] = useState("");
  const [status, setStatus] = useState<RoomsStatus | null>(null);

  const load = useCallback(async () => {
    try {
      const [res, st] = await Promise.all([
        api.listOrders({ date: date || undefined, table: table || undefined }),
        api.roomsStatus(date || todayISO()).catch(() => null),
      ]);
      setOrders(res.orders || []);
      setStatus(st as RoomsStatus | null);
    } catch (e: any) {
      if (String(e?.message).toLowerCase().includes("token") || String(e?.message).includes("401")) {
        router.replace("/admin/login");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [date, table, router]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const tok = await getToken();
        if (!tok) {
          router.replace("/admin/login");
          return;
        }
        if (active) {
          setLoading(true);
          await load();
        }
      })();
      return () => {
        active = false;
      };
    }, [load, router]),
  );

  const logout = async () => {
    await clearToken();
    router.replace("/admin/login");
  };

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{tt("orders")}</Text>
          <Text style={styles.headerSub}>Hotel Delfino</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity testID="nav-preview-btn" onPress={() => router.push("/admin/preview")} style={styles.headerBtn}>
            <Ionicons name="eye-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID="nav-printer-btn" onPress={() => router.push("/admin/printer")} style={styles.headerBtn}>
            <Ionicons name="print-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID="nav-summary-btn" onPress={() => router.push("/admin/summary")} style={styles.headerBtn}>
            <Ionicons name="stats-chart-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID="nav-menus-btn" onPress={() => router.push("/admin/menus")} style={styles.headerBtn}>
            <Ionicons name="book-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID="nav-qr-btn" onPress={() => router.push("/admin/qr")} style={styles.headerBtn}>
            <Ionicons name="qr-code-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID="nav-settings-btn" onPress={() => router.push("/admin/settings")} style={styles.headerBtn}>
            <Ionicons name="settings-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID="logout-btn" onPress={logout} style={styles.headerBtn}>
            <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.filters}>
        <DateField
          testID="filter-date"
          value={date}
          onChange={(d) => { setDate(d); }}
          label={tt("filter_date")}
          style={{ flex: 1.4 }}
        />
        <View style={[styles.filterField, { flex: 1 }]}>
          <Text style={styles.filterLabel}>{tt("filter_table")}</Text>
          <TextInput
            testID="filter-table"
            value={table}
            onChangeText={setTable}
            onSubmitEditing={load}
            placeholder="—"
            style={styles.filterInput}
            placeholderTextColor={COLORS.textMuted}
            keyboardType="number-pad"
          />
        </View>
        <TouchableOpacity testID="apply-filter-btn" style={styles.applyBtn} onPress={load}>
          <Ionicons name="search" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : (
        <FlatList
          data={orders}
          testID="orders-list"
          keyExtractor={(o) => o.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={{ padding: SPACING.md, paddingBottom: 80 }}
          ListHeaderComponent={status ? <RoomsStatusBanner status={status} /> : null}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="restaurant-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyTxt}>{tt("no_orders")}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`order-card-${item.id}`}
              style={styles.card}
              onPress={() => router.push({ pathname: "/admin/order/[id]", params: { id: item.id } })}
              activeOpacity={0.85}
            >
              <View style={styles.cardLeft}>
                <Text style={styles.cardTableLabel}>{tt("table")}</Text>
                <Text style={styles.cardTable}>{item.table_number}</Text>
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardRoom}>{tt("room")}: <Text style={styles.cardRoomVal}>{item.room_number}</Text></Text>
                <Text style={styles.cardMeta}>
                  {dayName(item.day_of_week, lang)} · {item.items.length} {item.items.length === 1 ? "piatto" : "piatti"}
                </Text>
                <Text style={styles.cardTime}>{formatTime(item.created_at)}</Text>
              </View>
              <View style={styles.cardRight}>
                <View style={[styles.statusPill, item.status === "sent" ? styles.statusSent : styles.statusNew]}>
                  <Text style={[styles.statusTxt, item.status === "sent" ? { color: "#fff" } : { color: COLORS.primary }]}>
                    {item.status === "sent" ? tt("status_sent") : tt("status_new")}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} style={{ marginTop: 6 }} />
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

/* ---------- Rooms status banner (top of list) ---------- */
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
  emptyTxt: { color: COLORS.textMuted, fontSize: 13, fontStyle: "italic", paddingHorizontal: 4 },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontFamily: FONTS.heading, fontSize: 24, fontWeight: "700", color: COLORS.textMain },
  headerSub: { fontSize: 12, color: COLORS.textMuted },
  headerRight: { flexDirection: "row", gap: SPACING.xs },
  headerBtn: {
    width: 36, height: 36, alignItems: "center", justifyContent: "center",
    borderRadius: RADII.md, backgroundColor: COLORS.primaryLight,
  },
  filters: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  filterField: {},
  filterLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: "700", textTransform: "uppercase", marginBottom: 4 },
  filterInput: {
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: RADII.md, paddingHorizontal: SPACING.sm, paddingVertical: 10, fontSize: 13, color: COLORS.textMain,
    minHeight: 44,
  },
  applyBtn: {
    width: 42, height: 42, borderRadius: RADII.md, backgroundColor: COLORS.primary,
    alignItems: "center", justifyContent: "center",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", justifyContent: "center", padding: SPACING.xl, gap: SPACING.sm },
  emptyTxt: { color: COLORS.textMuted, fontSize: 14 },
  card: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  cardLeft: {
    width: 60, height: 60, borderRadius: RADII.md, backgroundColor: COLORS.primary,
    alignItems: "center", justifyContent: "center", marginRight: SPACING.md,
  },
  cardTableLabel: { color: "rgba(255,255,255,0.7)", fontSize: 10, fontWeight: "600", textTransform: "uppercase" },
  cardTable: { color: "#fff", fontFamily: FONTS.heading, fontSize: 24, fontWeight: "700" },
  cardBody: { flex: 1 },
  cardRoom: { fontSize: 14, color: COLORS.textMain, fontWeight: "500" },
  cardRoomVal: { fontWeight: "700" },
  cardMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  cardTime: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  cardRight: { alignItems: "flex-end" },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADII.full, borderWidth: 1, borderColor: COLORS.primary },
  statusNew: { backgroundColor: COLORS.primaryLight },
  statusSent: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  statusTxt: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
});
