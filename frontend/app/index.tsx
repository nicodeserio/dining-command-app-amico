import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { dayName } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { LangSwitcher, pickLocale, useT } from "@/src/ui";

const LOGO = require("../assets/images/logo.jpg");

const DISCLAIMER = {
  it: [
    "Non disponiamo di cucina specializzata per vegetariani, vegani, celiaci, intolleranti al lattosio, al glutine ed intolleranze ed allergie di vario genere come aglio, cipolla, prezzemolo ecc.",
    "Per la Vostra sicurezza alimentare, l'Hotel Delfino non si assume nessuna responsabilità in caso di contaminazioni e nessuna pietanza, verrà modificata.",
  ],
  en: [
    "We do not have a kitchen specialized for vegetarians, vegans, celiacs, lactose or gluten intolerants and other intolerances or allergies (garlic, onion, parsley, etc.).",
    "For your food safety, Hotel Delfino takes no responsibility in case of contamination and no dish will be modified.",
  ],
  de: [
    "Wir verfügen über keine spezialisierte Küche für Vegetarier, Veganer, Zöliakiebetroffene, Laktose- oder Glutenintolerante und sonstige Unverträglichkeiten oder Allergien (Knoblauch, Zwiebel, Petersilie usw.).",
    "Zu Ihrer Sicherheit übernimmt das Hotel Delfino keine Verantwortung für Kontaminationen und kein Gericht wird abgeändert.",
  ],
};

export default function GuestHome() {
  const router = useRouter();
  const { lang } = useLang();
  const tt = useT();
  const { day } = useLocalSearchParams<{ day?: string }>();
  const previewDay = day != null ? Math.max(0, Math.min(6, Number(day))) : null;
  const [menu, setMenu] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const m = previewDay != null ? await api.getMenuByDay(previewDay) : await api.todayMenu();
        setMenu(m);
      } catch (e: any) {
        setErr(e?.message ?? String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [previewDay]);

  if (loading) return <View style={styles.centered}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  if (err || !menu) return <View style={styles.centered}><Text style={{ color: COLORS.error }}>{err || "Errore"}</Text></View>;

  const dow = menu.day_of_week;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root} testID="guest-home">
      {previewDay != null ? (
        <View style={styles.previewBanner}>
          <Ionicons name="eye-outline" size={14} color="#fff" />
          <Text style={styles.previewBannerTxt}>ANTEPRIMA · vista ospite</Text>
          <TouchableOpacity onPress={() => router.replace("/admin/preview")} style={styles.previewBannerBtn}>
            <Text style={styles.previewBannerBtnTxt}>Chiudi</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }} />
        <LangSwitcher />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 130, alignItems: "center" }}>
        <Image source={LOGO} style={styles.logo} contentFit="contain" />

        <Text style={styles.hotel}>HOTEL DELFINO · ISOLA D'ELBA</Text>

        <Text style={styles.menuLabel}>{tt("todays_menu")}</Text>
        <Text style={styles.day}>{dayName(dow, lang)} · {pickLocale(menu.title, lang)}</Text>
        <Text style={styles.time}>
          {dow === 3
            ? "Ore 20:00"
            : "Ore 19:45"}
        </Text>
        {dow !== 3 ? (
          <Text style={styles.timeSub}>ingresso gradito entro le 20:30</Text>
        ) : null}

        <View style={styles.disclaimer}>
          <Ionicons name="information-circle-outline" size={22} color={COLORS.secondary} style={{ marginBottom: 8 }} />
          {DISCLAIMER[lang].map((p: string, i: number) => (
            <Text key={i} style={[styles.disclaimerTxt, i > 0 && { marginTop: SPACING.sm }]}>{p}</Text>
          ))}
        </View>
      </ScrollView>

      <SafeAreaView edges={["bottom"]} style={styles.ctaWrap} pointerEvents="box-none">
        <TouchableOpacity testID="start-order-btn" style={styles.cta} onPress={() => router.push("/order")} activeOpacity={0.9}>
          <Text style={styles.ctaTxt}>{tt("start_order")}</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity testID="staff-link" onPress={() => router.push("/admin/login")} style={styles.staffLink}>
          <Ionicons name="lock-closed-outline" size={12} color={COLORS.textMuted} />
          <Text style={styles.staffLinkTxt}>{tt("staff_access")}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background },
  topBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.md, paddingTop: SPACING.sm },
  logo: { width: 200, height: 200, marginTop: SPACING.lg, marginBottom: SPACING.md },
  hotel: { fontFamily: FONTS.heading, fontSize: 16, fontWeight: "700", color: COLORS.textMain, letterSpacing: 2, textAlign: "center", marginBottom: SPACING.xl },
  menuLabel: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: 2 },
  day: { fontFamily: FONTS.heading, fontSize: 24, fontWeight: "700", color: COLORS.primary, textAlign: "center", marginTop: 6 },
  time: { fontFamily: FONTS.heading, fontSize: 22, color: COLORS.textMain, fontWeight: "800", textAlign: "center", marginTop: 10, letterSpacing: 0.5 },
  timeSub: { fontSize: 15, color: COLORS.textMuted, fontWeight: "600", textAlign: "center", marginTop: 4, marginBottom: SPACING.xl, fontStyle: "italic" },
  disclaimer: { padding: SPACING.lg, borderRadius: RADII.md, backgroundColor: COLORS.secondaryLight, borderWidth: 1, borderColor: COLORS.secondary, alignItems: "center", marginTop: SPACING.md },
  disclaimerTxt: { fontSize: 14, color: COLORS.textMain, textAlign: "center", lineHeight: 21, fontWeight: "500" },
  ctaWrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: SPACING.md, paddingBottom: SPACING.sm },
  cta: { backgroundColor: COLORS.primary, paddingVertical: 16, paddingHorizontal: 24, borderRadius: RADII.full, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, shadowColor: "#000", shadowOpacity: 0.2, shadowOffset: { width: 0, height: 6 }, shadowRadius: 10, elevation: 6 },
  ctaTxt: { color: "#fff", fontWeight: "700", fontSize: 16 },
  staffLink: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "center", paddingVertical: 10, marginTop: 4 },
  staffLinkTxt: { fontSize: 11, color: COLORS.textMuted, textDecorationLine: "underline" },
  previewBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: COLORS.secondary, paddingVertical: 6, paddingHorizontal: SPACING.md },
  previewBannerTxt: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 1, flex: 1, textAlign: "center" },
  previewBannerBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: "#fff" },
  previewBannerBtnTxt: { color: "#fff", fontSize: 11, fontWeight: "700" },
});
