import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, getToken } from "@/src/api";
import { dayName } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { pickLocale } from "@/src/ui";

const DAYS = [0, 1, 2, 3, 4, 5, 6];

function countDishes(menu: any): number {
  if (!menu) return 0;
  // Mare/Terra menus: sum items per variant (informative)
  if (menu.variants_mode === "mare_terra" && Array.isArray(menu.variants)) {
    return menu.variants.reduce((sum: number, v: any) => {
      return sum + (v.categories || []).reduce((s: number, c: any) => s + (c.items?.length || 0), 0);
    }, 0);
  }
  return (menu.categories || []).reduce((sum: number, c: any) => sum + (c.items?.length || 0), 0);
}

export default function AdminPreview() {
  const router = useRouter();
  const { lang } = useLang();
  const [menus, setMenus] = useState<Record<number, any>>({});
  const [loading, setLoading] = useState(true);
  const todayDow = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1; // ISO: Mon=0..Sun=6

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.all(
        DAYS.map((d) => api.getMenuByDay(d).catch(() => null)),
      );
      const map: Record<number, any> = {};
      DAYS.forEach((d, i) => { map[d] = results[i]; });
      setMenus(map);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const tok = await getToken();
        if (!tok) { router.replace("/admin/login"); return; }
        await load();
      })();
    }, [load, router]),
  );

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={COLORS.textMain} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Anteprima Menu</Text>
          <Text style={styles.sub}>Vista ospite di ogni giorno della settimana</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: 60 }}>
          <View style={styles.legend}>
            <Ionicons name="information-circle-outline" size={16} color={COLORS.secondary} />
            <Text style={styles.legendTxt}>
              Tocca un giorno per vedere esattamente cosa vedrà l'ospite.
            </Text>
          </View>
          {DAYS.map((d) => {
            const m = menus[d];
            const isToday = d === todayDow;
            const isSpecial = m?.variants_mode === "mare_terra";
            return (
              <View key={d} style={[styles.card, isToday && styles.cardToday]}>
                <View style={styles.cardHead}>
                  <View style={[styles.dowBadge, isToday && styles.dowBadgeOn]}>
                    <Text style={[styles.dowBadgeTxt, isToday && { color: "#fff" }]}>
                      {dayName(d, lang).slice(0, 3).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>
                      {dayName(d, lang)}{isToday ? " · oggi" : ""}
                    </Text>
                    <Text style={styles.cardSub}>
                      {m ? pickLocale(m.title, lang) : "Menu mancante"}
                    </Text>
                    {m ? (
                      <Text style={styles.cardMeta}>
                        {countDishes(m)} pietanze
                        {isSpecial ? "  ·  Menu Mare/Terra" : ""}
                      </Text>
                    ) : null}
                  </View>
                  {isSpecial ? (
                    <View style={styles.specialPill}>
                      <Ionicons name="star" size={11} color={COLORS.secondary} />
                      <Text style={styles.specialPillTxt}>Speciale</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    testID={`preview-home-${d}`}
                    onPress={() => router.push({ pathname: "/", params: { day: String(d) } })}
                    style={[styles.actionBtn, styles.actionBtnPrimary]}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="phone-portrait-outline" size={16} color="#fff" />
                    <Text style={styles.actionBtnTxt}>Homepage</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    testID={`preview-order-${d}`}
                    onPress={() => router.push({ pathname: "/order", params: { day: String(d) } })}
                    style={[styles.actionBtn, styles.actionBtnGhost]}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="restaurant-outline" size={16} color={COLORS.primary} />
                    <Text style={[styles.actionBtnTxt, { color: COLORS.primary }]}>Ordina</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.sm,
  },
  iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.textMain },
  sub: { fontSize: 12, color: COLORS.textMuted },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  legend: {
    flexDirection: "row", alignItems: "center", gap: 8,
    padding: SPACING.sm, marginBottom: SPACING.md,
    backgroundColor: COLORS.secondaryLight, borderRadius: RADII.md,
    borderWidth: 1, borderColor: COLORS.secondary,
  },
  legendTxt: { fontSize: 12, color: COLORS.textMain, flex: 1 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: RADII.lg,
    borderWidth: 1, borderColor: COLORS.border,
    padding: SPACING.md, marginBottom: SPACING.sm,
  },
  cardToday: { borderColor: COLORS.primary, borderWidth: 2 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  dowBadge: {
    width: 48, height: 48, borderRadius: RADII.md,
    backgroundColor: COLORS.primaryLight, alignItems: "center", justifyContent: "center",
  },
  dowBadgeOn: { backgroundColor: COLORS.primary },
  dowBadgeTxt: { fontSize: 11, fontWeight: "800", color: COLORS.primary, letterSpacing: 1 },
  cardTitle: { fontFamily: FONTS.heading, fontSize: 16, fontWeight: "700", color: COLORS.textMain },
  cardSub: { fontSize: 13, color: COLORS.primary, fontWeight: "600", marginTop: 2 },
  cardMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  specialPill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: RADII.full,
    backgroundColor: COLORS.secondaryLight, borderWidth: 1, borderColor: COLORS.secondary,
  },
  specialPillTxt: { fontSize: 10, fontWeight: "800", color: COLORS.secondary, textTransform: "uppercase" },
  cardActions: { flexDirection: "row", gap: SPACING.sm, marginTop: SPACING.md },
  actionBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 10, borderRadius: RADII.md,
  },
  actionBtnPrimary: { backgroundColor: COLORS.primary },
  actionBtnGhost: { backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.primary },
  actionBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },
});
