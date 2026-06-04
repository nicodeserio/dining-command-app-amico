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

// Quantities per item id, scoped by category for cleaner reads.
type Quantities = Record<string, Record<string, number>>;

export default function OrderScreen() {
  const router = useRouter();
  const { lang } = useLang();
  const tt = useT();
  const [menu, setMenu] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [quantities, setQuantities] = useState<Quantities>({});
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

  const changeQty = (catKey: string, itemId: string, delta: number) => {
    setQuantities((prev) => {
      const cat = { ...(prev[catKey] || {}) };
      const next = Math.max(0, Math.min(99, (cat[itemId] || 0) + delta));
      if (next === 0) delete cat[itemId];
      else cat[itemId] = next;
      return { ...prev, [catKey]: cat };
    });
  };

  const totals = useMemo(() => {
    let dishes = 0;
    let unique = 0;
    Object.values(quantities).forEach((cat) => {
      Object.values(cat).forEach((q) => {
        dishes += q;
        if (q > 0) unique += 1;
      });
    });
    return { dishes, unique };
  }, [quantities]);

  const submit = async () => {
    setErrorMsg(null);
    if (!table.trim()) return setErrorMsg(tt("please_table"));
    if (!room.trim()) return setErrorMsg(tt("please_room"));
    if (totals.dishes === 0) return setErrorMsg(tt("please_select"));

    setSubmitting(true);
    try {
      const items: any[] = [];
      menu.categories.forEach((cat: any) => {
        const cQ = quantities[cat.key] || {};
        Object.entries(cQ).forEach(([id, qty]) => {
          const found = cat.items.find((i: any) => i.id === id);
          if (found && qty > 0) {
            items.push({ item_id: id, category_key: cat.key, name_it: found.name.it, quantity: qty });
          }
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
                const qty = quantities[cat.key]?.[it.id] || 0;
                const isOn = qty > 0;
                return (
                  <View
                    key={it.id}
                    style={[styles.item, isOn && styles.itemOn]}
                    testID={`dish-${it.id}`}
                  >
                    <View style={{ flex: 1, paddingRight: SPACING.sm }}>
                      <Text style={styles.itemTitle}>{pickLocale(it.name, lang)}</Text>
                      {it.allergens?.length ? (
                        <View style={styles.allergRow}>
                          {it.allergens.map((a: string) => <AllergenBadge key={a} code={a} />)}
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.qtyControls}>
                      <TouchableOpacity
                        testID={`qty-minus-${it.id}`}
                        onPress={() => changeQty(cat.key, it.id, -1)}
                        disabled={qty === 0}
                        style={[styles.qtyBtn, qty === 0 && styles.qtyBtnDisabled]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="remove" size={18} color={qty === 0 ? COLORS.textMuted : COLORS.primary} />
                      </TouchableOpacity>
                      <Text style={[styles.qtyValue, isOn && styles.qtyValueOn]} testID={`qty-value-${it.id}`}>{qty}</Text>
                      <TouchableOpacity
                        testID={`qty-plus-${it.id}`}
                        onPress={() => changeQty(cat.key, it.id, +1)}
                        style={styles.qtyBtn}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="add" size={18} color={COLORS.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>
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
            <Text style={styles.countTxt} testID="selected-count">
              {totals.dishes} {totals.dishes === 1 ? "piatto" : "piatti"}
            </Text>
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
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  itemOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  itemTitle: { fontSize: 15, color: COLORS.textMain, fontWeight: "500" },
  allergRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
  qtyControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  qtyBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnDisabled: { borderColor: COLORS.border, backgroundColor: COLORS.background },
  qtyValue: {
    minWidth: 22,
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
    color: COLORS.textMuted,
  },
  qtyValueOn: { color: COLORS.primary, fontSize: 18 },
  err: { color: COLORS.error, marginTop: SPACING.sm, textAlign: "center", fontWeight: "600" },
  submitWrap: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  submitInner: { flexDirection: "row", alignItems: "center", padding: SPACING.md },
  countTxt: { fontSize: 13, fontWeight: "700", color: COLORS.textMuted },
});
