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
// For "secondi", we instead use the seconds counter map below.
type Quantities = Record<string, Record<string, number>>;
// For secondi: per-item quantities split by side variant.
type SecondiQty = Record<string, { INS: number; CONT: number; NONE: number }>;

export default function OrderScreen() {
  const router = useRouter();
  const { lang } = useLang();
  const tt = useT();
  const [menu, setMenu] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [quantities, setQuantities] = useState<Quantities>({});
  const [secondi, setSecondi] = useState<SecondiQty>({});
  const [table, setTable] = useState("");
  const [room, setRoom] = useState("");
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

  const changeSecondoQty = (itemId: string, variant: "INS" | "CONT" | "NONE", delta: number) => {
    setSecondi((prev) => {
      const cur = prev[itemId] || { INS: 0, CONT: 0, NONE: 0 };
      const nextVal = Math.max(0, Math.min(99, cur[variant] + delta));
      const next = { ...cur, [variant]: nextVal };
      if (next.INS === 0 && next.CONT === 0 && next.NONE === 0) {
        const { [itemId]: _drop, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: next };
    });
  };

  // Identify Insalata vs Contorno del giorno from the "contorni" category.
  const sideOptions = useMemo(() => {
    if (!menu) return { ins: null as any, cont: null as any };
    const c = menu.categories.find((x: any) => x.key === "contorni");
    if (!c) return { ins: null, cont: null };
    let ins: any = null;
    let cont: any = null;
    for (const it of c.items) {
      const n = (it.name?.it || "").toLowerCase();
      if (!ins && n.includes("insalata")) ins = it;
      else if (!cont) cont = it;
    }
    return { ins, cont };
  }, [menu]);

  const setSide = (itemId: string, value: "INS" | "CONT" | "NONE") => {
    // legacy helper kept for backwards compat; unused now
    void itemId; void value;
  };

  const totals = useMemo(() => {
    let dishes = 0;
    Object.entries(quantities).forEach(([catKey, m]) => {
      if (catKey === "secondi") return; // counted from secondi map
      Object.values(m).forEach((q) => { dishes += q; });
    });
    Object.values(secondi).forEach((v) => { dishes += v.INS + v.CONT + v.NONE; });
    return { dishes };
  }, [quantities, secondi]);

  const submit = async () => {
    setErrorMsg(null);
    if (!table.trim()) return setErrorMsg(tt("please_table"));
    if (!room.trim()) return setErrorMsg(tt("please_room"));
    if (totals.dishes === 0) return setErrorMsg(tt("please_select"));

    setSubmitting(true);
    try {
      const items: any[] = [];
      const skipCat = (k: string) => k === "contorni" || k === "secondi";
      const allCats = [...menu.categories, ...(menu.kids_menu?.categories || [])];
      allCats.forEach((cat: any) => {
        if (skipCat(cat.key)) return;
        const cQ = quantities[cat.key] || {};
        Object.entries(cQ).forEach(([id, qty]) => {
          const found = cat.items.find((i: any) => i.id === id);
          if (found && qty > 0) {
            items.push({
              item_id: id,
              category_key: cat.key,
              name_it: found.name.it,
              short_it: found.short_it || found.name.it.split(" ")[0],
              quantity: qty,
            });
          }
        });
      });
      // Secondi: explode into one entry per side variant.
      const secondiCat = menu.categories.find((c: any) => c.key === "secondi");
      if (secondiCat) {
        for (const [itemId, splits] of Object.entries(secondi)) {
          const found = secondiCat.items.find((i: any) => i.id === itemId);
          if (!found) continue;
          const variants: ("INS" | "CONT" | "NONE")[] = ["INS", "CONT", "NONE"];
          for (const v of variants) {
            const q = splits[v];
            if (!q || q <= 0) continue;
            const payload: any = {
              item_id: itemId,
              category_key: "secondi",
              name_it: found.name.it,
              short_it: found.short_it || found.name.it.split(" ")[0],
              quantity: q,
            };
            if (v === "INS" && sideOptions.ins) {
              payload.side = "INS";
              payload.side_name_it = sideOptions.ins.name.it;
            } else if (v === "CONT" && sideOptions.cont) {
              payload.side = "CONT";
              payload.side_name_it = sideOptions.cont.name.it;
            }
            items.push(payload);
          }
        }
      }
      const created = await api.createOrder({
        table_number: table.trim(),
        room_number: room.trim(),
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
    return <View style={styles.centered}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  }

  const renderItem = (cat: any, it: any, opts: { kids?: boolean } = {}) => {
    // Secondi get a special 3-line renderer (INS / CONT / no-side counters).
    if (cat.key === "secondi") {
      const splits = secondi[it.id] || { INS: 0, CONT: 0, NONE: 0 };
      const total = splits.INS + splits.CONT + splits.NONE;
      const isOn = total > 0;
      return (
        <View key={it.id} style={[styles.item, isOn && styles.itemOn]} testID={`dish-${it.id}`}>
          <View style={{ marginBottom: 8 }}>
            <Text style={styles.itemTitle}>{pickLocale(it.name, lang)}</Text>
            {it.allergens?.length ? (
              <View style={styles.allergRow}>
                {it.allergens.map((a: string) => <AllergenBadge key={a} code={a} />)}
              </View>
            ) : null}
          </View>
          {(["INS", "CONT", "NONE"] as const).map((variant) => {
            const label = variant === "INS"
              ? `con ${sideOptions.ins ? pickLocale(sideOptions.ins.name, lang) : "Insalata"}`
              : variant === "CONT"
                ? `con ${sideOptions.cont ? pickLocale(sideOptions.cont.name, lang) : "Contorno"}`
                : (lang === "it" ? "senza contorno" : lang === "en" ? "no side" : "ohne Beilage");
            // Hide the variant row if the option doesn't exist for this menu (e.g. no INS).
            if (variant === "INS" && !sideOptions.ins) return null;
            if (variant === "CONT" && !sideOptions.cont) return null;
            const q = splits[variant];
            return (
              <View key={variant} style={styles.variantRow} testID={`secondo-${it.id}-${variant}`}>
                <Text style={styles.variantLabel}>{label}</Text>
                <View style={styles.qtyControls}>
                  <TouchableOpacity
                    testID={`qty-minus-${it.id}-${variant}`}
                    onPress={() => changeSecondoQty(it.id, variant, -1)}
                    disabled={q === 0}
                    style={[styles.qtyBtn, q === 0 && styles.qtyBtnDisabled]}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="remove" size={18} color={q === 0 ? COLORS.textMuted : COLORS.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.qtyValue, q > 0 && styles.qtyValueOn]} testID={`qty-value-${it.id}-${variant}`}>{q}</Text>
                  <TouchableOpacity
                    testID={`qty-plus-${it.id}-${variant}`}
                    onPress={() => changeSecondoQty(it.id, variant, +1)}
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
      );
    }

    const qty = quantities[cat.key]?.[it.id] || 0;
    const isOn = qty > 0;
    return (
      <View key={it.id} style={[styles.item, isOn && (opts.kids ? styles.itemOnKids : styles.itemOn)]} testID={`dish-${it.id}`}>
        <View style={styles.itemRow}>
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
              style={[styles.qtyBtn, opts.kids && styles.qtyBtnKids, qty === 0 && styles.qtyBtnDisabled]}
              activeOpacity={0.7}
            >
              <Ionicons name="remove" size={18} color={qty === 0 ? COLORS.textMuted : (opts.kids ? COLORS.secondary : COLORS.primary)} />
            </TouchableOpacity>
            <Text style={[styles.qtyValue, isOn && (opts.kids ? styles.qtyValueOnKids : styles.qtyValueOn)]} testID={`qty-value-${it.id}`}>{qty}</Text>
            <TouchableOpacity
              testID={`qty-plus-${it.id}`}
              onPress={() => changeQty(cat.key, it.id, +1)}
              style={[styles.qtyBtn, opts.kids && styles.qtyBtnKids]}
              activeOpacity={0.7}
            >
              <Ionicons name="add" size={18} color={opts.kids ? COLORS.secondary : COLORS.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // Filter out the standalone "contorni" category from rendering — contorni are picked per secondo.
  const visibleCats = menu.categories.filter((c: any) => c.key !== "contorni");

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tt("start_order")}</Text>
        <LangSwitcher />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
          <View style={styles.tableRow}>
            <View style={{ flex: 1 }}>
              <Field label={tt("table_number")} required>
                <TextInput testID="input-table" style={styles.input} value={table} onChangeText={setTable} keyboardType="number-pad" placeholder="12" placeholderTextColor={COLORS.textMuted} />
              </Field>
            </View>
            <View style={{ width: SPACING.md }} />
            <View style={{ flex: 1 }}>
              <Field label={tt("room_number")} required>
                <TextInput testID="input-room" style={styles.input} value={room} onChangeText={setRoom} placeholder="204" placeholderTextColor={COLORS.textMuted} />
              </Field>
            </View>
          </View>

          {visibleCats.map((cat: any) => (
            <View key={cat.key} style={styles.catBlock}>
              <Text style={styles.catTitle}>{pickLocale(cat.title, lang)}</Text>
              {cat.items.map((it: any) => renderItem(cat, it))}
            </View>
          ))}

          {menu.kids_menu ? (
            <View style={styles.kidsBlock} testID="kids-menu-section">
              <View style={styles.kidsHeader}>
                <Ionicons name="happy-outline" size={20} color={COLORS.secondary} />
                <Text style={styles.kidsTitle}>{pickLocale(menu.kids_menu.title, lang)}</Text>
              </View>
              {menu.kids_menu.categories.map((cat: any) => (
                <View key={cat.key} style={{ marginBottom: SPACING.md }}>
                  <Text style={styles.kidsCatTitle}>{pickLocale(cat.title, lang)}</Text>
                  {cat.items.map((it: any) => renderItem(cat, it, { kids: true }))}
                </View>
              ))}
            </View>
          ) : null}

          {errorMsg ? <Text style={styles.err}>{errorMsg}</Text> : null}
        </ScrollView>

        <SafeAreaView edges={["bottom"]} style={styles.submitWrap}>
          <View style={styles.submitInner}>
            <Text style={styles.countTxt} testID="selected-count">{totals.dishes} {totals.dishes === 1 ? "piatto" : "piatti"}</Text>
            <View style={{ flex: 1, marginLeft: SPACING.md }}>
              <Button testID="submit-order-btn" label={tt("submit_order")} onPress={submit} loading={submitting} fullWidth />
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
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: SPACING.sm },
  iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.textMain },
  tableRow: { flexDirection: "row", paddingTop: SPACING.md },
  input: { backgroundColor: COLORS.surface, borderRadius: RADII.md, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: 15, color: COLORS.textMain },
  catBlock: { marginTop: SPACING.lg },
  catTitle: { fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.primary, marginBottom: SPACING.sm },
  item: { backgroundColor: COLORS.surface, borderRadius: RADII.md, borderWidth: 1, borderColor: COLORS.border, padding: SPACING.md, marginBottom: SPACING.sm },
  itemRow: { flexDirection: "row", alignItems: "center" },
  itemOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  itemOnKids: { borderColor: COLORS.secondary, backgroundColor: "#fff" },
  itemTitle: { fontSize: 15, color: COLORS.textMain, fontWeight: "500" },
  allergRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
  qtyControls: { flexDirection: "row", alignItems: "center", gap: 8 },
  qtyBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: COLORS.primary, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  qtyBtnKids: { borderColor: COLORS.secondary },
  qtyBtnDisabled: { borderColor: COLORS.border, backgroundColor: COLORS.background },
  qtyValue: { minWidth: 22, textAlign: "center", fontWeight: "700", fontSize: 16, color: COLORS.textMuted },
  qtyValueOn: { color: COLORS.primary, fontSize: 18 },
  qtyValueOnKids: { color: COLORS.secondary, fontSize: 18 },
  sideRow: { marginTop: SPACING.sm, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border, borderStyle: "dashed" },
  variantRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border, borderStyle: "dashed" },
  variantLabel: { flex: 1, fontSize: 14, color: COLORS.textMain, fontWeight: "500", paddingRight: SPACING.sm },
  sideLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  sideChoices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  sideChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADII.full, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, flexShrink: 0 },
  sideChipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  sideChipTxt: { fontSize: 13, color: COLORS.textMain, fontWeight: "600" },
  sideChipTxtOn: { color: "#fff" },
  kidsBlock: { marginTop: SPACING.xl, padding: SPACING.md, borderRadius: RADII.lg, backgroundColor: COLORS.secondaryLight, borderWidth: 1, borderColor: COLORS.secondary },
  kidsHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: SPACING.sm },
  kidsTitle: { fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.secondary },
  kidsCatTitle: { fontSize: 13, fontWeight: "800", color: COLORS.secondary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6, marginTop: SPACING.xs },
  err: { color: COLORS.error, marginTop: SPACING.sm, textAlign: "center", fontWeight: "600" },
  submitWrap: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border },
  submitInner: { flexDirection: "row", alignItems: "center", padding: SPACING.md },
  countTxt: { fontSize: 13, fontWeight: "700", color: COLORS.textMuted },
});
