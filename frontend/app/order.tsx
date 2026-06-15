import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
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

// Standard quantities per non-secondi category.
type Quantities = Record<string, Record<string, number>>;
// For secondi: per-item quantities split by side variant.
type SecondiQty = Record<string, { INS: number; CONT: number; NONE: number }>;

// One ready-for-submit line item (also used for the confirm summary).
type LineItem = {
  item_id: string;
  category_key: string;
  name_it: string;
  short_it: string;
  quantity: number;
  side?: "INS" | "CONT";
  side_name_it?: string;
  cooking?: "rare" | "medium" | "well_done";
};

// Cooking counters per item-id: each cooking has its own side breakdown.
// counts[cooking][side] = number of portions with that combo.
// e.g. { rare: {INS: 1, CONT: 0}, medium: {INS: 0, CONT: 2}, well_done: {INS: 0, CONT: 0} }
type CookingSideCounts = {
  rare:      { INS: number; CONT: number };
  medium:    { INS: number; CONT: number };
  well_done: { INS: number; CONT: number };
};
const emptyCookingSide = (): CookingSideCounts => ({
  rare:      { INS: 0, CONT: 0 },
  medium:    { INS: 0, CONT: 0 },
  well_done: { INS: 0, CONT: 0 },
});
const sumCookingSide = (c: CookingSideCounts): number =>
  c.rare.INS + c.rare.CONT + c.medium.INS + c.medium.CONT + c.well_done.INS + c.well_done.CONT;

// Localized labels for cooking choices (cached for confirm screen)
const COOKING_LABELS: Record<string, Record<string, string>> = {
  rare:      { it: "Al sangue",  en: "Rare",       de: "Blutig" },
  medium:    { it: "Media",      en: "Medium",     de: "Medium" },
  well_done: { it: "Ben cotto",  en: "Well done",  de: "Durchgebraten" },
};

export default function OrderScreen() {
  const router = useRouter();
  const { lang } = useLang();
  const tt = useT();
  const { day } = useLocalSearchParams<{ day?: string }>();
  const previewDay = day != null ? Math.max(0, Math.min(6, Number(day))) : null;
  const [menu, setMenu] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [allergenLegend, setAllergenLegend] = useState<any[]>([]);
  const [quantities, setQuantities] = useState<Quantities>({});
  const [secondi, setSecondi] = useState<SecondiQty>({});
  // Cooking + side counters per item-id (used by secondi that declare a "cooking" option).
  // Each portion is described by (cooking, side). Replaces the simpler `secondi` map for
  // those items: the dish total quantity is the sum of all sub-counters.
  const [cookingChoices, setCookingChoices] = useState<Record<string, CookingSideCounts>>({});

  // Bump combo (cooking, side) by +/- delta. Min 0.
  const bumpCookCombo = (itemId: string, cook: "rare" | "medium" | "well_done", side: "INS" | "CONT", delta: number) => {
    setCookingChoices((prev) => {
      const cur = prev[itemId] || emptyCookingSide();
      const nextVal = Math.max(0, Math.min(20, cur[cook][side] + delta));
      const nextCook = { ...cur[cook], [side]: nextVal };
      const next = { ...cur, [cook]: nextCook };
      return { ...prev, [itemId]: next };
    });
  };
  // For mare/terra days: independent count per variant key (Mare AND Terra together allowed)
  const [variantCounts, setVariantCounts] = useState<Record<string, number>>({});
  const [table, setTable] = useState("");
  const [room, setRoom] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [alertVisible, setAlertVisible] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const m = previewDay != null ? await api.getMenuByDay(previewDay) : await api.todayMenu();
        setMenu(m);
        // Initialise counts to 0 for each variant (no default selection now)
        if (m?.variants_mode === "mare_terra" && Array.isArray(m.variants) && m.variants.length > 0) {
          const init: Record<string, number> = {};
          m.variants.forEach((v: any) => { init[v.key] = 0; });
          setVariantCounts(init);
        }
      } finally {
        setLoading(false);
      }
      // Fetch allergen legend (best-effort)
      try {
        const al = await api.getAllergens();
        setAllergenLegend(al.allergens || []);
      } catch {}
    })();
  }, [previewDay]);

  // Adjust how many of a given variant (e.g. "mare" / "terra") have been ordered.
  const changeVariantCount = (key: string, delta: number) => {
    setVariantCounts((prev) => {
      const next = { ...prev };
      next[key] = Math.max(0, Math.min(20, (prev[key] || 0) + delta));
      return next;
    });
  };

  // sideOptions: in Mare/Terra mode the contorni are baked into each variant,
  // so we don't need the INS/CONT split. Use top-level categories for normal days.
  const sideOptions = useMemo(() => {
    if (!menu) return { ins: null as any, cont: null as any };
    if (menu.variants_mode === "mare_terra") return { ins: null, cont: null };
    const cats = (menu.categories || []) as any[];
    const c = cats.find((x: any) => x.key === "contorni");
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

  // Total count of a secondo. Sub-buckets INS/CONT count "with side"; the
  // remainder (total - INS - CONT) is implicitly "senza contorno".
  const changeSecondoTotal = (itemId: string, delta: number) => {
    setSecondi((prev) => {
      const cur = prev[itemId] || { INS: 0, CONT: 0, NONE: 0 };
      const total = cur.INS + cur.CONT + cur.NONE;
      const newTotal = Math.max(0, Math.min(99, total + delta));
      // Auto-trim cooking counts when total decreases
      if (newTotal < total) trimCookingTo(itemId, newTotal);
      if (newTotal === 0) {
        const { [itemId]: _drop, ...rest } = prev;
        return rest;
      }
      // Adjust NONE so that INS+CONT+NONE = newTotal. INS and CONT only move
      // explicitly via the dedicated +/− buttons below.
      let none = newTotal - cur.INS - cur.CONT;
      if (none < 0) {
        // Should not normally happen because we cap INS/CONT by total below,
        // but guard against it by clamping CONT then INS.
        let cont = cur.CONT;
        let ins = cur.INS;
        let extra = -none;
        const removeCont = Math.min(cont, extra);
        cont -= removeCont;
        extra -= removeCont;
        ins = Math.max(0, ins - extra);
        return { ...prev, [itemId]: { INS: ins, CONT: cont, NONE: 0 } };
      }
      return { ...prev, [itemId]: { INS: cur.INS, CONT: cur.CONT, NONE: none } };
    });
  };

  // Side counter: bump INS or CONT by ±1, but never exceed the secondo total
  // and never go below 0. NONE auto-adjusts so total stays the same.
  const bumpSide = (itemId: string, variant: "INS" | "CONT", delta: number) => {
    setSecondi((prev) => {
      const cur = prev[itemId];
      if (!cur) return prev; // can't add a side before adding the secondo
      const total = cur.INS + cur.CONT + cur.NONE;
      const next = { ...cur };
      if (delta > 0) {
        if (next.NONE === 0) return prev; // no implicit "no side" portion left to convert
        next[variant] += 1;
        next.NONE -= 1;
      } else {
        if (next[variant] === 0) return prev;
        next[variant] -= 1;
        next.NONE += 1;
      }
      void total;
      return { ...prev, [itemId]: next };
    });
  };

  const clearAll = () => {
    setQuantities({});
    setSecondi({});
    setVariantCounts((prev) => {
      const next: Record<string, number> = {};
      Object.keys(prev).forEach((k) => { next[k] = 0; });
      return next;
    });
  };

  const totals = useMemo(() => {
    let dishes = 0;
    Object.entries(quantities).forEach(([catKey, m]) => {
      if (catKey === "secondi" || catKey === "contorni") return;
      Object.values(m).forEach((q) => { dishes += q; });
    });
    Object.values(secondi).forEach((v) => { dishes += v.INS + v.CONT + v.NONE; });
    // Cooking-driven items (Angus etc.): sum all combos
    Object.values(cookingChoices).forEach((c) => { dishes += sumCookingSide(c); });
    // For mare/terra menus, sum across both variants (Mare + Terra)
    if (menu?.variants_mode === "mare_terra") {
      dishes += Object.values(variantCounts).reduce((s, n) => s + (n || 0), 0);
    }
    return { dishes };
  }, [quantities, secondi, menu, variantCounts, cookingChoices]);

  // Build the items array for submit AND for the confirm summary screen.
  const computedItems: LineItem[] = useMemo(() => {
    if (!menu) return [];
    const out: LineItem[] = [];
    const isMareTerra = menu.variants_mode === "mare_terra";
    // For mare/terra: emit one line per category of EACH chosen variant
    // with quantity = variantCounts[variant.key]. Both can be > 0 in the same order.
    if (isMareTerra) {
      for (const v of (menu.variants || [])) {
        const qty = variantCounts[v.key] || 0;
        if (qty <= 0) continue;
        for (const cat of v.categories) {
          for (const it of cat.items) {
            out.push({
              item_id: it.id,
              category_key: cat.key,
              name_it: it.name.it,
              short_it: it.name.it,
              quantity: qty,
            });
          }
        }
      }
      // Also include kids menu picks (with the usual NONE category handling).
      for (const cat of (menu.kids_menu?.categories || [])) {
        const cQ = quantities[cat.key] || {};
        Object.entries(cQ).forEach(([id, qty]) => {
          const found = cat.items.find((i: any) => i.id === id);
          if (found && qty > 0) {
            out.push({
              item_id: id,
              category_key: cat.key,
              name_it: found.name.it,
              short_it: found.short_it || found.name.it.split(" ")[0],
              quantity: qty,
            });
          }
        });
      }
      return out;
    }
    // Standard days (unchanged)
    const adultCats = menu.categories;
    const allCats = [...adultCats, ...(menu.kids_menu?.categories || [])];
    allCats.forEach((cat: any) => {
      if (cat.key === "secondi" || cat.key === "contorni") return;
      const cQ = quantities[cat.key] || {};
      Object.entries(cQ).forEach(([id, qty]) => {
        const found = cat.items.find((i: any) => i.id === id);
        if (found && qty > 0) {
          out.push({
            item_id: id,
            category_key: cat.key,
            name_it: found.name.it,
            short_it: found.short_it || found.name.it.split(" ")[0],
            quantity: qty,
          });
        }
      });
    });
    const secondiCat = menu.categories.find((c: any) => c.key === "secondi");
    if (secondiCat) {
      // Branch A: items with cooking → emit one line per (cooking, side) combo with qty
      for (const it of secondiCat.items) {
        if (!it.cooking) continue;
        const counts = cookingChoices[it.id];
        if (!counts) continue;
        const cookOpts = ["rare", "medium", "well_done"] as const;
        for (const ck of cookOpts) {
          for (const sd of ["INS", "CONT"] as const) {
            const q = counts[ck][sd];
            if (q <= 0) continue;
            const sideOpt = sd === "INS" ? sideOptions.ins : sideOptions.cont;
            const payload: LineItem = {
              item_id: it.id,
              category_key: "secondi",
              name_it: it.name.it,
              short_it: it.short_it || it.name.it.split(" ")[0],
              quantity: q,
              cooking: ck,
            };
            if (sideOpt) {
              payload.side = sd;
              payload.side_name_it = sideOpt.name.it;
            }
            out.push(payload);
          }
        }
      }
      // Branch B: standard secondi (no cooking) → emit by INS/CONT/NONE
      for (const [itemId, splits] of Object.entries(secondi)) {
        const found = secondiCat.items.find((i: any) => i.id === itemId);
        if (!found || found.cooking) continue; // already handled above
        const variants: ("INS" | "CONT" | "NONE")[] = ["INS", "CONT", "NONE"];
        for (const v of variants) {
          const q = splits[v];
          if (!q || q <= 0) continue;
          const payload: LineItem = {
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
          out.push(payload);
        }
      }
    }
    return out;
  }, [menu, quantities, secondi, sideOptions, variantCounts, cookingChoices]);

  const openConfirm = () => {
    setErrorMsg(null);
    if (previewDay != null) {
      setErrorMsg("Modalità anteprima: invio disabilitato");
      setAlertVisible(true);
      return;
    }
    if (!room.trim()) {
      setErrorMsg(tt("please_room"));
      setAlertVisible(true);
      return;
    }
    if (totals.dishes === 0) {
      setErrorMsg(tt("please_select"));
      setAlertVisible(true);
      return;
    }
    // Verifica scelte cottura obbligatorie - non serve più validazione qui,
    // perché ogni porzione di un piatto con cooking ha già intrinsecamente
    // cottura+contorno scelti dall'utente (vedi UI a matrice).
    setConfirmOpen(true);
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const created = await api.createOrder({
        table_number: table.trim(),
        room_number: room.trim(),
        items: computedItems,
        language: lang,
      });
      setConfirmOpen(false);
      router.replace({ pathname: "/success", params: { id: created.id, table: table.trim(), room: room.trim() } });
    } catch (e: any) {
      setErrorMsg(e?.message ?? "Error");
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !menu) {
    return <View style={styles.centered}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  }

  const renderItem = (cat: any, it: any, opts: { kids?: boolean } = {}) => {
    if (cat.key === "secondi") {
      // Branch A: items with mandatory cooking → matrix UI (cooking × side)
      if (it.cooking && Array.isArray(it.cooking.options)) {
        const counts = cookingChoices[it.id] || emptyCookingSide();
        const total = sumCookingSide(counts);
        const isOn = total > 0;
        const cookOpts = it.cooking.options as { value: "rare"|"medium"|"well_done"; label: any }[];
        // Build side label/availability info once
        const sideList: { key: "INS"|"CONT"; label: string }[] = [];
        if (sideOptions.ins) sideList.push({ key: "INS", label: `+ ${pickLocale(sideOptions.ins.name, lang)}` });
        if (sideOptions.cont) sideList.push({ key: "CONT", label: `+ ${pickLocale(sideOptions.cont.name, lang)}` });
        return (
          <View key={it.id} style={[styles.item, isOn && styles.itemOn]} testID={`dish-${it.id}`}>
            <View style={styles.itemRow}>
              <View style={{ flex: 1, paddingRight: SPACING.sm }}>
                <Text style={styles.itemTitle}>{pickLocale(it.name, lang)}</Text>
                {it.allergens?.length ? (
                  <View style={styles.allergRow}>
                    {it.allergens.map((a: string) => <AllergenBadge key={a} code={a} />)}
                  </View>
                ) : null}
              </View>
              <Text style={[styles.qtyValue, isOn && styles.qtyValueOn]} testID={`qty-value-${it.id}`}>{total}</Text>
            </View>
            <Text style={styles.cookingHint}>
              {lang === "en" ? "Choose cooking + side for each portion" : lang === "de" ? "Wähle Garung + Beilage pro Portion" : "Scegli cottura + contorno per ogni porzione"}
            </Text>
            {cookOpts.map((opt) => {
              const ck = opt.value;
              const cookCount = counts[ck].INS + counts[ck].CONT;
              return (
                <View key={ck} style={styles.cookGroup} testID={`cooking-${it.id}-${ck}`}>
                  <View style={styles.cookGroupHead}>
                    <Text style={[styles.cookGroupTitle, cookCount > 0 && { color: COLORS.primary }]}>
                      {pickLocale(opt.label, lang)}
                    </Text>
                    <Text style={[styles.cookGroupCount, cookCount > 0 && { color: COLORS.primary, fontWeight: "800" }]}>{cookCount}</Text>
                  </View>
                  {sideList.map((sd) => {
                    const v = counts[ck][sd.key];
                    return (
                      <View key={sd.key} style={styles.variantRow} testID={`combo-${it.id}-${ck}-${sd.key}`}>
                        <Text style={styles.variantLabel}>{sd.label}</Text>
                        <View style={styles.qtyControls}>
                          <TouchableOpacity
                            testID={`combo-${it.id}-${ck}-${sd.key}-minus`}
                            onPress={() => bumpCookCombo(it.id, ck, sd.key, -1)}
                            disabled={v === 0}
                            style={[styles.qtyBtnSmall, v === 0 && styles.qtyBtnDisabled]}
                            activeOpacity={0.7}
                          >
                            <Ionicons name="remove" size={14} color={v === 0 ? COLORS.textMuted : COLORS.primary} />
                          </TouchableOpacity>
                          <Text style={[styles.qtyValueSmall, v > 0 && styles.qtyValueOn]}>{v}</Text>
                          <TouchableOpacity
                            testID={`combo-${it.id}-${ck}-${sd.key}-plus`}
                            onPress={() => bumpCookCombo(it.id, ck, sd.key, +1)}
                            style={styles.qtyBtnSmall}
                            activeOpacity={0.7}
                          >
                            <Ionicons name="add" size={14} color={COLORS.primary} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        );
      }
      // Branch B: standard secondi (existing behavior with INS/CONT/NONE)
      const splits = secondi[it.id] || { INS: 0, CONT: 0, NONE: 0 };
      const total = splits.INS + splits.CONT + splits.NONE;
      const isOn = total > 0;
      return (
        <View key={it.id} style={[styles.item, isOn && styles.itemOn]} testID={`dish-${it.id}`}>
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
                onPress={() => changeSecondoTotal(it.id, -1)}
                disabled={total === 0}
                style={[styles.qtyBtn, total === 0 && styles.qtyBtnDisabled]}
                activeOpacity={0.7}
              >
                <Ionicons name="remove" size={18} color={total === 0 ? COLORS.textMuted : COLORS.primary} />
              </TouchableOpacity>
              <Text style={[styles.qtyValue, isOn && styles.qtyValueOn]} testID={`qty-value-${it.id}`}>{total}</Text>
              <TouchableOpacity
                testID={`qty-plus-${it.id}`}
                onPress={() => changeSecondoTotal(it.id, +1)}
                style={styles.qtyBtn}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={18} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          </View>
          {isOn ? (
            <View style={{ marginTop: SPACING.sm }}>
              {(["INS", "CONT"] as const).map((variant) => {
                if (variant === "INS" && !sideOptions.ins) return null;
                if (variant === "CONT" && !sideOptions.cont) return null;
                const label = variant === "INS"
                  ? `+ ${sideOptions.ins ? pickLocale(sideOptions.ins.name, lang) : "Insalata"}`
                  : `+ ${sideOptions.cont ? pickLocale(sideOptions.cont.name, lang) : "Contorno"}`;
                const q = splits[variant];
                const canAdd = splits.NONE > 0;
                return (
                  <View key={variant} style={styles.variantRow} testID={`secondo-${it.id}-${variant}`}>
                    <Text style={styles.variantLabel}>{label}</Text>
                    <View style={styles.qtyControls}>
                      <TouchableOpacity
                        testID={`qty-minus-${it.id}-${variant}`}
                        onPress={() => bumpSide(it.id, variant, -1)}
                        disabled={q === 0}
                        style={[styles.qtyBtnSmall, q === 0 && styles.qtyBtnDisabled]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="remove" size={14} color={q === 0 ? COLORS.textMuted : COLORS.primary} />
                      </TouchableOpacity>
                      <Text style={[styles.qtyValueSmall, q > 0 && styles.qtyValueOn]} testID={`qty-value-${it.id}-${variant}`}>{q}</Text>
                      <TouchableOpacity
                        testID={`qty-plus-${it.id}-${variant}`}
                        onPress={() => bumpSide(it.id, variant, +1)}
                        disabled={!canAdd}
                        style={[styles.qtyBtnSmall, !canAdd && styles.qtyBtnDisabled]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="add" size={14} color={!canAdd ? COLORS.textMuted : COLORS.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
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

  // Hide the standalone "Contorni" category — contorni are picked per-secondo.
  const isMareTerra = menu.variants_mode === "mare_terra";
  const visibleCats = isMareTerra ? [] : menu.categories.filter((c: any) => c.key !== "contorni");

  // Section labels for the confirm summary. Kids items are merged into adult sections.
  const SECTION_LABEL_IT: Record<string, string> = {
    antipasto: "Antipasto",
    primi: "Primi",
    secondi: "Secondi",
    dolce: "Dolce",
  };
  const SECTION_ORDER = ["antipasto", "primi", "secondi", "dolce"];
  const KIDS_TO_ADULT: Record<string, string> = {
    kids_primi: "primi",
    kids_secondi: "secondi",
    kids_freddi: "secondi",
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      {previewDay != null ? (
        <View style={styles.previewBanner}>
          <Ionicons name="eye-outline" size={14} color="#fff" />
          <Text style={styles.previewBannerTxt}>ANTEPRIMA · l'invio è disabilitato</Text>
          <TouchableOpacity onPress={() => router.replace("/admin/preview")} style={styles.previewBannerBtn}>
            <Text style={styles.previewBannerBtnTxt}>Chiudi</Text>
          </TouchableOpacity>
        </View>
      ) : null}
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
              <Field label={tt("room_number")} required>
                <TextInput
                  testID="input-room"
                  style={[styles.input, styles.inputHighlight, !!errorMsg && !room.trim() && styles.inputError]}
                  value={room}
                  onChangeText={(v) => { setRoom(v); if (errorMsg) setErrorMsg(null); }}
                  placeholder="es. 204"
                  placeholderTextColor="#8a7a3d"
                  keyboardType="number-pad"
                />
              </Field>
            </View>
            <View style={{ width: SPACING.md }} />
            <View style={{ flex: 1 }}>
              <Field label={`${tt("table_number")} (opz.)`}>
                <TextInput testID="input-table" style={styles.input} value={table} onChangeText={setTable} keyboardType="number-pad" placeholder="—" placeholderTextColor={COLORS.textMuted} />
              </Field>
            </View>
          </View>

          {totals.dishes > 0 ? (
            <TouchableOpacity testID="clear-all-btn" onPress={clearAll} style={styles.clearBtn} activeOpacity={0.7}>
              <Ionicons name="trash-outline" size={14} color={COLORS.error} />
              <Text style={styles.clearBtnTxt}>Svuota tutto</Text>
            </TouchableOpacity>
          ) : null}

          {/* Mare/Terra day: two cards, independent +/- counters. Both can be used in the same order. */}
          {isMareTerra && menu.variants?.length ? (
            <View style={{ marginTop: SPACING.lg }}>
              <Text style={styles.variantHint}>Scegli quanti menu Mare e/o Terra</Text>
              {menu.variants.map((v: any) => {
                const count = variantCounts[v.key] || 0;
                const active = count > 0;
                return (
                  <View
                    key={v.key}
                    testID={`variant-${v.key}`}
                    style={[styles.variantCard, active && styles.variantCardActive]}
                  >
                    <View style={styles.variantCardHead}>
                      <Ionicons name={v.icon === "fish" ? "fish" : "leaf"} size={24} color={active ? COLORS.primary : COLORS.textMuted} />
                      <Text style={[styles.variantCardTitle, active && { color: COLORS.primary }]}>{pickLocale(v.label, lang)}</Text>
                    </View>
                    <View style={{ marginTop: SPACING.sm }}>
                      {v.categories.map((cat: any) => (
                        <View key={cat.key} style={{ marginBottom: 6 }}>
                          <Text style={styles.variantCatTitle}>{pickLocale(cat.title, lang).toUpperCase()}</Text>
                          {cat.items.map((it: any) => (
                            <Text key={it.id} style={styles.variantItemTxt}>· {pickLocale(it.name, lang)}</Text>
                          ))}
                        </View>
                      ))}
                    </View>
                    <View style={styles.variantQtyRow}>
                      <Text style={styles.variantQtyLabel}>Quanti menu?</Text>
                      <View style={styles.qtyControls}>
                        <TouchableOpacity
                          testID={`variant-qty-minus-${v.key}`}
                          onPress={() => changeVariantCount(v.key, -1)}
                          disabled={count === 0}
                          style={[styles.qtyBtn, count === 0 && styles.qtyBtnDisabled]}
                        >
                          <Ionicons name="remove" size={18} color={count === 0 ? COLORS.textMuted : COLORS.primary} />
                        </TouchableOpacity>
                        <Text style={[styles.qtyValue, count > 0 && styles.qtyValueOn]} testID={`variant-qty-value-${v.key}`}>{count}</Text>
                        <TouchableOpacity
                          testID={`variant-qty-plus-${v.key}`}
                          onPress={() => changeVariantCount(v.key, 1)}
                          style={styles.qtyBtn}
                        >
                          <Ionicons name="add" size={18} color={COLORS.primary} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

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

          {errorMsg && !alertVisible ? <Text style={styles.err}>{errorMsg}</Text> : null}

          {/* Legenda allergeni */}
          {allergenLegend.length > 0 ? (
            <View style={styles.legendBox}>
              <Text style={styles.legendTitle}>Legenda allergeni</Text>
              <View style={styles.legendGrid}>
                {allergenLegend.map((a: any) => (
                  <View key={a.code} style={styles.legendRow}>
                    <View style={styles.legendBadge}><Text style={styles.legendBadgeTxt}>{a.code}</Text></View>
                    <Text style={styles.legendLabel}>{a[lang] || a.it}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.legendNote}>
                * Alcuni prodotti potrebbero essere stati congelati all'origine o all'arrivo.
              </Text>
            </View>
          ) : null}
        </ScrollView>

        <SafeAreaView edges={["bottom"]} style={styles.submitWrap}>
          <View style={styles.submitInner}>
            <Text style={styles.countTxt} testID="selected-count">{totals.dishes} {totals.dishes === 1 ? "piatto" : "piatti"}</Text>
            <View style={{ flex: 1, marginLeft: SPACING.md }}>
              <Button testID="submit-order-btn" label={tt("submit_order")} onPress={openConfirm} fullWidth />
            </View>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>

      {/* Alert modal — visible when a validation error happens */}
      <Modal visible={alertVisible} animationType="fade" transparent onRequestClose={() => setAlertVisible(false)}>
        <View style={styles.alertOverlay}>
          <View style={styles.alertCard} testID="alert-modal">
            <View style={styles.alertIconWrap}>
              <Ionicons name="alert" size={36} color="#fff" />
            </View>
            <Text style={styles.alertTitle}>Attenzione</Text>
            <Text style={styles.alertMsg}>{errorMsg}</Text>
            <TouchableOpacity
              testID="alert-ok-btn"
              onPress={() => {
                setAlertVisible(false);
                // Auto focus dell'input camera se il problema è quello
                // (lo lasciamo passivo: il bordo rosso resta visibile finché non scrive)
              }}
              style={styles.alertBtn}
              activeOpacity={0.85}
            >
              <Text style={styles.alertBtnTxt}>Ho capito</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Confirm summary modal */}
      <Modal visible={confirmOpen} animationType="slide" transparent onRequestClose={() => setConfirmOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard} testID="confirm-summary">
            <Text style={styles.modalTitle}>Conferma comanda</Text>
            <Text style={styles.modalSub}>Camera {room}{table ? ` · Tavolo ${table}` : ""}</Text>
            <ScrollView style={{ maxHeight: 380, marginTop: SPACING.md }} contentContainerStyle={{ paddingBottom: SPACING.md }}>
              {SECTION_ORDER.map((sec) => {
                const lines = computedItems.filter((i) => {
                  const target = KIDS_TO_ADULT[i.category_key] ?? i.category_key;
                  return target === sec;
                });
                if (lines.length === 0) return null;
                return (
                  <View key={sec} style={{ marginBottom: SPACING.sm }}>
                    <Text style={styles.modalSection}>{SECTION_LABEL_IT[sec].toUpperCase()}</Text>
                    {lines.map((l, idx) => (
                      <View key={`${l.item_id}-${l.side || "x"}-${idx}`} style={styles.modalLine}>
                        <Text style={styles.modalLineTxt}>
                          {l.short_it} × {l.quantity}
                          {l.side === "INS" ? " + INS" : l.side === "CONT" ? " + CONT" : ""}
                        </Text>
                      </View>
                    ))}
                  </View>
                );
              })}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: SPACING.sm, marginTop: SPACING.md }}>
              <View style={{ flex: 1 }}>
                <Button testID="confirm-cancel-btn" label="Modifica" variant="secondary" onPress={() => setConfirmOpen(false)} fullWidth />
              </View>
              <View style={{ flex: 1 }}>
                <Button testID="confirm-send-btn" label="Conferma" onPress={submit} loading={submitting} fullWidth />
              </View>
            </View>
          </View>
        </View>
      </Modal>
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
  inputHighlight: { backgroundColor: "#FFF7C2", borderColor: "#E5C24A", borderWidth: 2, fontWeight: "700", fontSize: 17 },
  inputError: { borderColor: COLORS.error, backgroundColor: "#FFE6E6" },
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
  qtyBtnSmall: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.2, borderColor: COLORS.primary, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  qtyValueSmall: { minWidth: 20, textAlign: "center", fontWeight: "700", fontSize: 14, color: COLORS.textMuted },
  qtyBtnKids: { borderColor: COLORS.secondary },
  qtyBtnDisabled: { borderColor: COLORS.border, backgroundColor: COLORS.background },
  qtyValue: { minWidth: 22, textAlign: "center", fontWeight: "700", fontSize: 16, color: COLORS.textMuted },
  qtyValueOn: { color: COLORS.primary, fontSize: 18 },
  qtyValueOnKids: { color: COLORS.secondary, fontSize: 18 },
  variantRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border, borderStyle: "dashed" },
  variantLabel: { flex: 1, fontSize: 14, color: COLORS.textMain, fontWeight: "500", paddingRight: SPACING.sm },
  // Cooking matrix (cooking groups × side counters)
  cookingHint: { fontSize: 11, fontStyle: "italic", color: COLORS.textMuted, marginTop: 4, marginBottom: 4 },
  cookGroup: { marginTop: 8, paddingTop: 6, paddingBottom: 4, paddingHorizontal: 8, backgroundColor: COLORS.primaryLight, borderRadius: 8 },
  cookGroupHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: COLORS.border, borderStyle: "dashed" },
  cookGroupTitle: { fontSize: 14, fontWeight: "700", color: COLORS.textMain, textTransform: "uppercase", letterSpacing: 0.4 },
  cookGroupCount: { fontSize: 14, color: COLORS.textMuted, fontWeight: "700" },
  // Cooking picker (legacy, unused)
  cookingRow: { paddingVertical: 8 },
  cookingHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  cookingLabel: { fontSize: 13, color: COLORS.error, fontWeight: "700" },
  cookingCounter: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted },
  cookingItemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 },
  cookingItemLabel: { flex: 1, fontSize: 14, color: COLORS.textMain, fontWeight: "500" },
  cookingChips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cookingChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  cookingChipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  cookingChipTxt: { fontSize: 13, color: COLORS.textMain, fontWeight: "600" },
  cookingChipTxtOn: { color: "#fff", fontWeight: "700" },
  kidsBlock: { marginTop: SPACING.xl, padding: SPACING.md, borderRadius: RADII.lg, backgroundColor: COLORS.secondaryLight, borderWidth: 1, borderColor: COLORS.secondary },
  kidsHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: SPACING.sm },
  kidsTitle: { fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.secondary },
  kidsCatTitle: { fontSize: 13, fontWeight: "800", color: COLORS.secondary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6, marginTop: SPACING.xs },
  err: { color: COLORS.error, marginTop: SPACING.sm, textAlign: "center", fontWeight: "600" },
  submitWrap: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border },
  submitInner: { flexDirection: "row", alignItems: "center", padding: SPACING.md },
  countTxt: { fontSize: 13, fontWeight: "700", color: COLORS.textMuted },
  clearBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-end", paddingVertical: 6, paddingHorizontal: 10, marginTop: SPACING.sm, borderRadius: RADII.full, borderWidth: 1, borderColor: COLORS.error, backgroundColor: "#fff" },
  clearBtnTxt: { color: COLORS.error, fontSize: 12, fontWeight: "700" },
  variantToggleWrap: { marginTop: SPACING.lg, padding: SPACING.sm, backgroundColor: COLORS.primaryLight, borderRadius: RADII.lg, borderWidth: 1, borderColor: COLORS.primary },
  variantHint: { fontSize: 12, color: COLORS.primary, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10, textAlign: "center" },
  variantCard: { backgroundColor: COLORS.surface, borderRadius: RADII.lg, borderWidth: 2, borderColor: COLORS.border, padding: SPACING.md, marginBottom: SPACING.sm },
  variantCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  variantCardHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  variantCardTitle: { flex: 1, fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.textMain },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: COLORS.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.primary },
  variantCatTitle: { fontSize: 11, fontWeight: "800", color: COLORS.secondary, letterSpacing: 1, marginTop: 4 },
  variantItemTxt: { fontSize: 14, color: COLORS.textMain, marginLeft: 6, marginTop: 2 },
  variantQtyRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: SPACING.md, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.primary, borderStyle: "dashed" },
  variantQtyLabel: { fontSize: 14, fontWeight: "700", color: COLORS.primary },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: COLORS.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, paddingBottom: SPACING.xl },
  modalTitle: { fontFamily: FONTS.heading, fontSize: 22, fontWeight: "700", color: COLORS.textMain },
  modalSub: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  modalSection: { fontSize: 11, fontWeight: "800", color: COLORS.primary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 },
  modalLine: { paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalLineTxt: { fontSize: 15, color: COLORS.textMain, fontWeight: "500" },
  previewBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: COLORS.secondary, paddingVertical: 6, paddingHorizontal: SPACING.md },
  previewBannerTxt: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 1, flex: 1, textAlign: "center" },
  previewBannerBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: "#fff" },
  previewBannerBtnTxt: { color: "#fff", fontSize: 11, fontWeight: "700" },
  alertOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: SPACING.lg },
  alertCard: { width: "100%", maxWidth: 360, backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.lg, alignItems: "center", borderTopWidth: 6, borderTopColor: COLORS.error, shadowColor: "#000", shadowOpacity: 0.25, shadowOffset: { width: 0, height: 8 }, shadowRadius: 16, elevation: 12 },
  alertIconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.error, alignItems: "center", justifyContent: "center", marginTop: -8 },
  alertTitle: { fontFamily: FONTS.heading, fontSize: 22, fontWeight: "800", color: COLORS.textMain, marginTop: SPACING.md },
  alertMsg: { fontSize: 15, color: COLORS.textMain, textAlign: "center", marginTop: SPACING.sm, lineHeight: 22 },
  alertBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.error, paddingVertical: 14, paddingHorizontal: 36, borderRadius: RADII.full, minWidth: 200, alignItems: "center" },
  alertBtnTxt: { color: "#fff", fontWeight: "800", fontSize: 16, letterSpacing: 0.5 },
  legendBox: { marginTop: SPACING.xl, padding: SPACING.md, borderRadius: RADII.md, backgroundColor: COLORS.secondaryLight, borderWidth: 1, borderColor: COLORS.secondary },
  legendTitle: { fontFamily: FONTS.heading, fontSize: 15, fontWeight: "800", color: COLORS.textMain, marginBottom: SPACING.sm, textAlign: "center", textTransform: "uppercase", letterSpacing: 1 },
  legendGrid: { flexDirection: "row", flexWrap: "wrap" },
  legendRow: { flexDirection: "row", alignItems: "center", width: "50%", paddingVertical: 4, paddingRight: 8 },
  legendBadge: { minWidth: 28, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: COLORS.secondary, marginRight: 8, alignItems: "center" },
  legendBadgeTxt: { fontSize: 11, fontWeight: "800", color: "#fff" },
  legendLabel: { fontSize: 12, color: COLORS.textMain, flex: 1, fontWeight: "500" },
  legendNote: { marginTop: SPACING.sm, fontSize: 11, fontStyle: "italic", color: COLORS.textMuted, textAlign: "center" },
});
