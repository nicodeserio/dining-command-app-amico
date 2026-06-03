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
import { dayName } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { Button, useT } from "@/src/ui";

export default function MenusAdmin() {
  const router = useRouter();
  const tt = useT();
  const { lang } = useLang();
  const [day, setDay] = useState<number>(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1);
  const [menu, setMenu] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(false);

  const load = async (d: number) => {
    setLoading(true);
    try {
      const m = await api.getMenuByDay(d);
      // strip metadata fields used only for response
      delete m.allergens;
      delete m.frozen_note;
      setMenu(m);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(day); }, [day]);

  const setItemField = (catIdx: number, itemIdx: number, langKey: "it" | "en" | "de", value: string) => {
    setMenu((prev: any) => {
      const next = { ...prev, categories: prev.categories.map((c: any, ci: number) =>
        ci !== catIdx ? c : { ...c, items: c.items.map((it: any, ii: number) =>
          ii !== itemIdx ? it : { ...it, name: { ...it.name, [langKey]: value } },
        ) },
      ) };
      return next;
    });
  };

  const setAllergens = (catIdx: number, itemIdx: number, value: string) => {
    setMenu((prev: any) => ({
      ...prev,
      categories: prev.categories.map((c: any, ci: number) =>
        ci !== catIdx ? c : { ...c, items: c.items.map((it: any, ii: number) =>
          ii !== itemIdx ? it : { ...it, allergens: value.split(",").map((s) => s.trim()).filter(Boolean) },
        ) },
      ),
    }));
  };

  const addItem = (catIdx: number) => {
    setMenu((prev: any) => ({
      ...prev,
      categories: prev.categories.map((c: any, ci: number) =>
        ci !== catIdx ? c : {
          ...c,
          items: [...c.items, { id: `new-${Date.now()}`, name: { it: "", en: "", de: "" }, allergens: [] }],
        },
      ),
    }));
  };

  const removeItem = (catIdx: number, itemIdx: number) => {
    setMenu((prev: any) => ({
      ...prev,
      categories: prev.categories.map((c: any, ci: number) =>
        ci !== catIdx ? c : { ...c, items: c.items.filter((_: any, ii: number) => ii !== itemIdx) },
      ),
    }));
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.updateMenu(day, { title: menu.title, categories: menu.categories });
      setSavedTick(true);
      setTimeout(() => setSavedTick(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const dayShortLabels = ["L", "M", "M", "G", "V", "S", "D"];

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tt("menus")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.dayTabs}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => {
          const active = d === day;
          return (
            <TouchableOpacity
              key={d}
              testID={`day-tab-${d}`}
              style={[styles.dayTab, active && styles.dayTabActive]}
              onPress={() => setDay(d)}
            >
              <Text style={[styles.dayTabTxt, active && styles.dayTabTxtActive]}>{dayShortLabels[d]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.dayLabel}>{dayName(day, lang)}</Text>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        {loading || !menu ? (
          <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
            {menu.categories.map((cat: any, ci: number) => (
              <View key={cat.key} style={styles.catBlock}>
                <Text style={styles.catTitle}>{cat.title.it}</Text>
                {cat.items.map((it: any, ii: number) => (
                  <View key={`${ci}-${ii}`} style={styles.itemEdit}>
                    <TextInput
                      testID={`item-it-${cat.key}-${ii}`}
                      placeholder="Italiano"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.editInput}
                      value={it.name.it}
                      onChangeText={(v) => setItemField(ci, ii, "it", v)}
                    />
                    <TextInput
                      testID={`item-en-${cat.key}-${ii}`}
                      placeholder="English"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.editInput}
                      value={it.name.en}
                      onChangeText={(v) => setItemField(ci, ii, "en", v)}
                    />
                    <TextInput
                      testID={`item-de-${cat.key}-${ii}`}
                      placeholder="Deutsch"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.editInput}
                      value={it.name.de}
                      onChangeText={(v) => setItemField(ci, ii, "de", v)}
                    />
                    <TextInput
                      testID={`item-allerg-${cat.key}-${ii}`}
                      placeholder="Allergeni (es: G, L, U)"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.editInput}
                      value={(it.allergens || []).join(", ")}
                      onChangeText={(v) => setAllergens(ci, ii, v)}
                    />
                    <TouchableOpacity testID={`remove-item-${cat.key}-${ii}`} style={styles.removeBtn} onPress={() => removeItem(ci, ii)}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.error} />
                      <Text style={styles.removeBtnTxt}>{tt("remove")}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity testID={`add-item-${cat.key}`} style={styles.addBtn} onPress={() => addItem(ci)}>
                  <Text style={styles.addBtnTxt}>{tt("add_item")}</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        )}

        <SafeAreaView edges={["bottom"]} style={styles.saveWrap}>
          <View style={{ flexDirection: "row", alignItems: "center", padding: SPACING.md, gap: SPACING.sm }}>
            <Button testID="save-menu-btn" label={savedTick ? tt("saved") : tt("save")} onPress={save} loading={saving} fullWidth />
          </View>
        </SafeAreaView>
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
  dayTabs: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: SPACING.md, paddingTop: SPACING.sm },
  dayTab: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  dayTabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  dayTabTxt: { fontWeight: "700", color: COLORS.textMain },
  dayTabTxtActive: { color: "#fff" },
  dayLabel: { textAlign: "center", color: COLORS.textMuted, marginTop: 4, fontSize: 13, fontWeight: "600" },
  catBlock: { marginTop: SPACING.lg },
  catTitle: { fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.primary, marginBottom: SPACING.sm },
  itemEdit: { backgroundColor: COLORS.surface, padding: SPACING.sm, borderRadius: RADII.md, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.sm, gap: 6 },
  editInput: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADII.sm, paddingHorizontal: SPACING.sm, paddingVertical: 10, fontSize: 13, color: COLORS.textMain },
  removeBtn: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end" },
  removeBtnTxt: { color: COLORS.error, fontWeight: "600", fontSize: 12 },
  addBtn: { alignSelf: "flex-start", paddingVertical: 8, paddingHorizontal: 12, borderRadius: RADII.md, backgroundColor: COLORS.primaryLight },
  addBtnTxt: { color: COLORS.primary, fontWeight: "700", fontSize: 13 },
  saveWrap: { backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border },
});
