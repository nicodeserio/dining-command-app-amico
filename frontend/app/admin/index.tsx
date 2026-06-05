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
import { dayName } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { useT } from "@/src/ui";

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function AdminOrders() {
  const router = useRouter();
  const tt = useT();
  const { lang } = useLang();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [table, setTable] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.listOrders({ date: date || undefined, table: table || undefined });
      setOrders(res.orders || []);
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
        <View style={[styles.filterField, { flex: 1.4 }]}>
          <Text style={styles.filterLabel}>{tt("filter_date")}</Text>
          <TextInput
            testID="filter-date"
            value={date}
            onChangeText={setDate}
            onSubmitEditing={load}
            placeholder="YYYY-MM-DD"
            style={styles.filterInput}
            placeholderTextColor={COLORS.textMuted}
          />
        </View>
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
