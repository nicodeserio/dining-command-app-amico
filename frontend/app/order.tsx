import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { AllergenBadge, Button, Field, LangSwitcher, pickLocale, useT } from "@/src/ui";

type Selected = Record<string, string[]>; // category_key -> array of item ids

export default function OrderScreen() {
  const router = useRouter();
  const { lang } = useLang();
  const tt = useT();
  const [menu, setMenu] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Selected>({});
  const [table, setTable] = useState("");
  const [room, setRoom] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const m = await api.todayMenu();
        setMenu(m);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const toggle = (catKey: string, itemId: string) => {
    setSelected((prev) => {
      const list = prev[catKey] || [];
      const exists = list.includes(itemId);
      const next = exists ? list.filter((x) => x !== itemId) : [...list, itemId];
      return { ...prev, [catKey]: next };
    });
  };

  const totalSelected = useMemo(
    () => Object.values(selected).reduce((acc, ar) => acc + ar.length, 0),
    [selected],
  );

  const submit = async () => {
    setErrorMsg(null);
    if (!table.trim()) return setErrorMsg(tt("please_table"));
    if (!room.trim()) return setErrorMsg(tt("please_room"));
    if (totalSelected === 0) return setErrorMsg(tt("please_select"));

    setSubmitting(true);
    try {
      const items: any[] = [];
      menu.categories.forEach((cat: any) => {
        (selected[cat.key] || []).forEach((id: string) => {
          const found = cat.items.find((i: any) => i.id === id);
          if (found) items.push({ item_id: id, category_key: cat.key, name_it: found.name.it });
        });
      });
      const created = await api.createOrder({
        table_number: table.trim(),
        room_number: room.trim(),
        notes: notes.trim() || undefined,
        items,
        language: lang,
      });
      router.replace({ pathname: "/success", params: { id: created.id, table: table.trim(), room: room.trim() } });
    } catch (e: any) {
      setErrorMsg(e?.message ?? "Error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !menu) {
    return (
      <View style={styles.centered}><ActivityIndicator color={COLORS.primary} size="large" /></View>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tt("start_order")}</Text>
        <LangSwitcher />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
          <View style={styles.tableRow}>
            <View style={{ flex: 1 }}>
              <Field label={tt("table_number")} required>
                <TextInput
                  testID="input-table"
                  style={styles.input}
                  value={table}
                  onChangeText={setTable}
                  keyboardType="number-pad"
                  placeholder="12"
                  placeholderTextColor={COLORS.textMuted}
                />
              </Field>
            </View>
            <View style={{ width: SPACING.md }} />
            <View style={{ flex: 1 }}>
              <Field label={tt("room_number")} required>
                <TextInput
                  testID="input-room"
                  style={styles.input}
                  value={room}
                  onChangeText={setRoom}
                  keyboardType="default"
                  placeholder="204"
                  placeholderTextColor={COLORS.textMuted}
                />
              </Field>
            </View>
          </View>

          {menu.categories.map((cat: any) => (
            <View key={cat.key} style={styles.catBlock}>
              <Text style={styles.catTitle}>{pickLocale(cat.title, lang)}</Text>
              {cat.items.map((it: any) => {
                const isOn = (selected[cat.key] || []).includes(it.id);
                return (
                  <TouchableOpacity
                    key={it.id}
                    testID={`select-${it.id}`}
                    onPress={() => toggle(cat.key, it.id)}
                    style={[styles.item, isOn && styles.itemOn]}
                    activeOpacity={0.85}
                  >
                    <View style={[styles.checkbox, isOn && styles.checkboxOn]}>
                      {isOn ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{pickLocale(it.name, lang)}</Text>
                      {it.allergens?.length ? (
                        <View style={styles.allergRow}>
                          {it.allergens.map((a: string) => <AllergenBadge key={a} code={a} />)}
                        </View>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}

          <Field label={tt("notes")}>
            <TextInput
              testID="input-notes"
              value={notes}
              onChangeText={setNotes}
              placeholder={tt("notes_placeholder")}
              placeholderTextColor={COLORS.textMuted}
              multiline
              style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
            />
          </Field>
          {errorMsg ? <Text style={styles.err}>{errorMsg}</Text> : null}
        </ScrollView>

        <SafeAreaView edges={["bottom"]} style={styles.submitWrap}>
          <View style={styles.submitInner}>
            <Text style={styles.countTxt} testID="selected-count">{totalSelected} {totalSelected === 1 ? "piatto" : "piatti"}</Text>
            <View style={{ flex: 1, marginLeft: SPACING.md }}>
              <Button
                testID="submit-order-btn"
                label={tt("submit_order")}
                onPress={submit}
                loading={submitting}
                fullWidth
              />
            </View>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background },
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
  headerTitle: { flex: 1, fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.textMain },
  tableRow: { flexDirection: "row", paddingTop: SPACING.md },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.textMain,
  },
  catBlock: { marginTop: SPACING.lg },
  catTitle: {
    fontFamily: FONTS.heading,
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.primary,
    marginBottom: SPACING.sm,
  },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  itemOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: COLORS.primary,
    alignItems: "center", justifyContent: "center", marginRight: SPACING.md, marginTop: 2,
  },
  checkboxOn: { backgroundColor: COLORS.primary },
  itemTitle: { fontSize: 15, color: COLORS.textMain, fontWeight: "500" },
  allergRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
  err: { color: COLORS.error, marginTop: SPACING.sm, textAlign: "center", fontWeight: "600" },
  submitWrap: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  submitInner: { flexDirection: "row", alignItems: "center", padding: SPACING.md },
  countTxt: { fontSize: 13, fontWeight: "700", color: COLORS.textMuted },
});
