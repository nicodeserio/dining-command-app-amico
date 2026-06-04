import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { dayName } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { AllergenBadge, LangSwitcher, pickLocale, useT } from "@/src/ui";

const HERO_IMAGE =
  "https://images.pexels.com/photos/31704659/pexels-photo-31704659.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";

export default function GuestHome() {
  const router = useRouter();
  const { lang } = useLang();
  const tt = useT();
  const [menu, setMenu] = useState<any>(null);
  const [info, setInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [m, i] = await Promise.all([api.todayMenu(), api.hotelInfo()]);
        setMenu(m);
        setInfo(i);
      } catch (e: any) {
        setErr(e?.message ?? String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <View style={styles.centered} testID="guest-loading">
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }
  if (err || !menu) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: COLORS.error }}>{err || "Errore"}</Text>
      </View>
    );
  }

  const dow = menu.day_of_week;

  return (
    <View style={styles.root} testID="guest-home">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
        stickyHeaderIndices={[]}
      >
        {/* Hero */}
        <View style={styles.heroWrap}>
          <Image source={{ uri: HERO_IMAGE }} style={styles.heroImg} contentFit="cover" transition={300} />
          <LinearGradient
            colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.55)"]}
            style={styles.heroGradient}
          />
          <SafeAreaView edges={["top"]} style={styles.heroTopRow}>
            <View style={{ flex: 1 }} />
            <LangSwitcher />
          </SafeAreaView>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroSmall}>{info?.hotel_name || "Hotel Delfino"}</Text>
            <Text style={styles.heroTitle}>{tt("todays_menu")}</Text>
            <Text style={styles.heroSubtitle}>
              {dayName(dow, lang)} · {pickLocale(menu.title, lang)}
            </Text>
          </View>
        </View>

        {/* Card lifted over hero */}
        <View style={styles.contentCard}>
          {menu.categories.map((cat: any) => (
            <View key={cat.key} style={styles.categoryBlock} testID={`category-${cat.key}`}>
              <Text style={styles.categoryHeader}>{pickLocale(cat.title, lang)}</Text>
              {cat.items.map((it: any) => (
                <View key={it.id} style={styles.dishRow} testID={`dish-${it.id}`}>
                  <View style={styles.dot} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dishName}>{pickLocale(it.name, lang)}</Text>
                    {it.allergens?.length ? (
                      <View style={styles.allergRow}>
                        {it.allergens.map((a: string) => (
                          <AllergenBadge key={a} code={a} />
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ))}

          {/* Kids menu (always available) */}
          {menu.kids_menu ? (
            <View style={styles.kidsCard} testID="kids-menu-card">
              <View style={styles.kidsHead}>
                <Ionicons name="happy" size={20} color={COLORS.secondary} />
                <Text style={styles.kidsTitleHero}>{pickLocale(menu.kids_menu.title, lang)}</Text>
              </View>
              {menu.kids_menu.categories.map((cat: any) => (
                <View key={cat.key} style={{ marginBottom: SPACING.sm }}>
                  <Text style={styles.kidsSubcat}>{pickLocale(cat.title, lang)}</Text>
                  {cat.items.map((it: any) => (
                    <View key={it.id} style={styles.kidsDishRow}>
                      <View style={[styles.dot, { backgroundColor: COLORS.secondary }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.dishName}>{pickLocale(it.name, lang)}</Text>
                        {it.allergens?.length ? (
                          <View style={styles.allergRow}>
                            {it.allergens.map((a: string) => <AllergenBadge key={a} code={a} />)}
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          ) : null}

          {/* Allergen legend */}
          <View style={styles.legendBlock}>
            <Text style={styles.legendTitle}>{tt("allergens")}</Text>
            <View style={styles.legendGrid}>
              {(menu.allergens || []).map((a: any) => (
                <View key={a.code} style={styles.legendItem}>
                  <View style={styles.legendCodeBox}><Text style={styles.legendCodeTxt}>{a.code}</Text></View>
                  <Text style={styles.legendItemTxt}>{pickLocale({ it: a.it, en: a.en, de: a.de }, lang)}</Text>
                </View>
              ))}
            </View>
            {menu.frozen_note ? (
              <Text style={styles.frozenNote}>{pickLocale(menu.frozen_note, lang)}</Text>
            ) : null}
          </View>

          {/* Staff link */}
          <TouchableOpacity
            testID="staff-link"
            style={styles.staffLink}
            onPress={() => router.push("/admin/login")}
          >
            <Ionicons name="lock-closed-outline" size={14} color={COLORS.textMuted} />
            <Text style={styles.staffLinkTxt}>{tt("staff_access")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Sticky CTA */}
      <SafeAreaView edges={["bottom"]} style={styles.ctaWrap} pointerEvents="box-none">
        <TouchableOpacity
          testID="start-order-btn"
          style={styles.cta}
          onPress={() => router.push("/order")}
          activeOpacity={0.9}
        >
          <Text style={styles.ctaTxt}>{tt("start_order")}</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background },
  heroWrap: { height: 320, width: "100%", position: "relative" },
  heroImg: { width: "100%", height: "100%" },
  heroGradient: { ...StyleSheet.absoluteFillObject },
  heroTopRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  heroTextWrap: { position: "absolute", left: SPACING.lg, right: SPACING.lg, bottom: SPACING.xl },
  heroSmall: { color: "#fff", fontSize: 12, fontWeight: "600", letterSpacing: 1.5, textTransform: "uppercase", opacity: 0.85 },
  heroTitle: { color: "#fff", fontSize: 36, fontWeight: "700", marginTop: 6, fontFamily: FONTS.heading },
  heroSubtitle: { color: "#fff", fontSize: 15, marginTop: 6, opacity: 0.95 },
  contentCard: {
    backgroundColor: COLORS.background,
    marginTop: -24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
  },
  categoryBlock: { marginBottom: SPACING.lg },
  categoryHeader: {
    fontFamily: FONTS.heading,
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.primary,
    marginBottom: SPACING.sm,
  },
  dishRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.secondary,
    marginTop: 8, marginRight: 10,
  },
  dishName: { fontSize: 16, color: COLORS.textMain, fontWeight: "500" },
  kidsCard: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: COLORS.secondaryLight,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  kidsHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: SPACING.sm },
  kidsTitleHero: { fontFamily: FONTS.heading, fontSize: 22, fontWeight: "700", color: COLORS.secondary },
  kidsSubcat: { fontSize: 12, fontWeight: "800", color: COLORS.secondary, textTransform: "uppercase", letterSpacing: 1, marginTop: 6, marginBottom: 4 },
  kidsDishRow: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 6 },
  allergRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
  legendBlock: { marginTop: SPACING.md, padding: SPACING.md, backgroundColor: COLORS.primaryLight, borderRadius: RADII.lg },
  legendTitle: { fontSize: 13, fontWeight: "700", color: COLORS.primary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 },
  legendGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  legendItem: { flexDirection: "row", alignItems: "center", width: "48%", marginVertical: 3 },
  legendCodeBox: {
    width: 26, height: 22, alignItems: "center", justifyContent: "center",
    backgroundColor: "#fff", borderRadius: RADII.sm, marginRight: 6,
    borderWidth: 1, borderColor: COLORS.secondary,
  },
  legendCodeTxt: { fontSize: 10, fontWeight: "700", color: COLORS.secondary },
  legendItemTxt: { fontSize: 12, color: COLORS.textMain, flex: 1 },
  frozenNote: { fontSize: 11, color: COLORS.textMuted, marginTop: SPACING.md, fontStyle: "italic", lineHeight: 16 },
  staffLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: SPACING.md, marginTop: SPACING.md },
  staffLinkTxt: { fontSize: 12, color: COLORS.textMuted, textDecorationLine: "underline" },
  ctaWrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: SPACING.md, paddingBottom: SPACING.sm },
  cta: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: RADII.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 6,
  },
  ctaTxt: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
