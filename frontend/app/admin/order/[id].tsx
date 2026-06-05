import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, getToken, pdfUrl } from "@/src/api";
import { dayName } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { Button, useT } from "@/src/ui";

const CATEGORY_LABEL: Record<string, string> = {
  antipasto: "Antipasto",
  primi: "Primi",
  secondi: "Secondi",
  dolce: "Dolce",
  kids_primi: "Bambini · Primi",
  kids_secondi: "Bambini · Secondi",
  kids_freddi: "Bambini · Piatti Freddi",
};

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const tt = useT();
  const { lang } = useLang();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [printerEmail, setPrinterEmail] = useState("");
  const [emailing, setEmailing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [o, s] = await Promise.all([api.getOrder(String(id)), api.getSettings()]);
        setOrder(o);
        setPrinterEmail(s?.printer_email || "");
      } catch (e: any) {
        setToast(e?.message || "Errore");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const openPdfWeb = async () => {
    const tok = await getToken();
    if (!tok) return;
    const url = pdfUrl(String(id), tok);
    if (Platform.OS === "web") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).window?.open?.(url, "_blank");
    } else {
      // Native: download to file then share/print
      const fileUri = `${FileSystem.cacheDirectory}comanda_${String(id).slice(0, 8)}.pdf`;
      try {
        const res = await FileSystem.downloadAsync(url, fileUri);
        if (Platform.OS === "ios" || Platform.OS === "android") {
          try {
            await Print.printAsync({ uri: res.uri });
          } catch {
            await Sharing.shareAsync(res.uri, { mimeType: "application/pdf" });
          }
        } else {
          await Linking.openURL(res.uri);
        }
      } catch (e) {
        await Linking.openURL(url);
      }
    }
  };

  const shareNative = async () => {
    const tok = await getToken();
    if (!tok) return;
    const url = pdfUrl(String(id), tok);
    if (Platform.OS === "web") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).window?.open?.(url, "_blank");
      return;
    }
    const fileUri = `${FileSystem.cacheDirectory}comanda_${String(id).slice(0, 8)}.pdf`;
    try {
      const res = await FileSystem.downloadAsync(url, fileUri);
      await Sharing.shareAsync(res.uri, { mimeType: "application/pdf", dialogTitle: "Comanda" });
    } catch (e: any) {
      setToast(String(e?.message || e));
    }
  };

  const emailNow = async () => {
    setEmailing(true);
    setToast(null);
    try {
      const res = await api.emailOrder(String(id), printerEmail.trim() || undefined);
      setToast(tt("email_sent_ok") + ` (${res.to})`);
      // refresh order
      const o = await api.getOrder(String(id));
      setOrder(o);
    } catch (e: any) {
      setToast(e?.message || "Errore invio");
    } finally {
      setEmailing(false);
    }
  };

  const reprintNow = async () => {
    setToast(null);
    try {
      await api.reprintOrder(String(id));
      setToast("Ristampa in coda. La stampante riceverà la comanda a breve.");
    } catch (e: any) {
      setToast(e?.message || "Errore ristampa");
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  }
  if (!order) {
    return <View style={styles.center}><Text>Ordine non trovato</Text></View>;
  }

  // Group by category
  const byCat: Record<string, any[]> = {};
  for (const it of order.items) {
    byCat[it.category_key] = byCat[it.category_key] || [];
    byCat[it.category_key].push(it);
  }

  const dt = new Date(order.created_at);
  const dateStr = dt.toLocaleString();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back-btn" style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Comanda #{String(id).slice(0, 8).toUpperCase()}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: 40 }}>
        {/* Ticket preview */}
        <View style={styles.ticket} testID="ticket-preview">
          <View style={styles.ticketHeader}>
            <Text style={styles.ticketHotel}>Hotel Delfino</Text>
            <Text style={styles.ticketCode}>#{String(id).slice(0, 8).toUpperCase()}</Text>
          </View>
          <View style={styles.ticketTableRow}>
            <View>
              <Text style={styles.ticketSmall}>{tt("table")}</Text>
              <Text style={styles.ticketBig}>{order.table_number}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.ticketSmall}>{tt("room")}</Text>
              <Text style={styles.ticketBig}>{order.room_number}</Text>
            </View>
          </View>
          <Text style={styles.ticketMeta}>{dateStr}</Text>
          <Text style={styles.ticketMeta}>{dayName(order.day_of_week, lang)} · {order.menu_title_it}</Text>

          <View style={styles.ticketDivider} />

          {["antipasto", "primi", "secondi", "contorni", "dolce", "kids_primi", "kids_secondi", "kids_freddi"].map((k) =>
            byCat[k] ? (
              <View key={k} style={{ marginBottom: SPACING.sm }}>
                <Text style={styles.ticketCat}>{CATEGORY_LABEL[k]?.toUpperCase()}</Text>
                {byCat[k].map((it) => {
                  const short = it.short_it || it.name_it;
                  const qty = it.quantity || 1;
                  return (
                    <View key={`${it.item_id}-${it.side || "x"}`} style={styles.ticketLine}>
                      <Text style={styles.ticketItem}>
                        {short} × {qty}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null,
          )}

          {order.notes ? (
            <View style={styles.notesBox}>
              <Text style={styles.ticketCat}>NOTE</Text>
              <Text style={styles.ticketItem}>{order.notes}</Text>
            </View>
          ) : null}

          {order.emailed_at ? (
            <Text style={styles.sentTag}>✓ Inviata alla stampante</Text>
          ) : null}
        </View>

        {/* Actions */}
        <View style={{ gap: SPACING.sm, marginTop: SPACING.md }}>
          <Button testID="reprint-btn" label="🖨  Ristampa in cucina" onPress={reprintNow} fullWidth />
          <Button testID="download-pdf-btn" label={tt("download_pdf")} onPress={openPdfWeb} variant="secondary" fullWidth />
          <Button testID="share-btn" label={tt("share")} onPress={shareNative} variant="secondary" fullWidth />
        </View>

        {/* Email block */}
        <View style={styles.emailBlock}>
          <Text style={styles.emailLabel}>{tt("printer_email")}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm }}>
            <TextInput
              testID="printer-email-input"
              style={styles.emailInput}
              value={printerEmail}
              onChangeText={setPrinterEmail}
              placeholder="stampante@hotel.it"
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor={COLORS.textMuted}
            />
          </View>
          <View style={{ marginTop: SPACING.sm }}>
            <Button
              testID="email-order-btn"
              label={tt("email_printer")}
              onPress={emailNow}
              loading={emailing}
              variant="secondary"
              fullWidth
            />
          </View>
        </View>

        {toast ? <Text style={styles.toast} testID="toast">{toast}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background },
  header: { flexDirection: "row", alignItems: "center", padding: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: FONTS.heading, fontSize: 16, fontWeight: "700", color: COLORS.textMain },
  ticket: {
    backgroundColor: COLORS.surface, borderRadius: RADII.lg, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border, borderStyle: "dashed",
  },
  ticketHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  ticketHotel: { fontFamily: FONTS.heading, fontSize: 18, fontWeight: "700", color: COLORS.primary },
  ticketCode: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted, letterSpacing: 1 },
  ticketTableRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: SPACING.sm },
  ticketSmall: { fontSize: 11, color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: 1 },
  ticketBig: { fontFamily: FONTS.heading, fontSize: 28, fontWeight: "700", color: COLORS.textMain },
  ticketMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  ticketDivider: { height: 1, backgroundColor: COLORS.border, marginVertical: SPACING.sm, borderStyle: "dashed" },
  ticketCat: { fontSize: 11, fontWeight: "800", color: COLORS.primary, letterSpacing: 1, marginBottom: 4 },
  ticketLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 },
  ticketItem: { fontSize: 14, color: COLORS.textMain, lineHeight: 18, flex: 1, paddingRight: 8 },
  ticketQty: { fontSize: 14, color: COLORS.textMain, fontWeight: "700" },
  notesBox: { marginTop: SPACING.sm, padding: SPACING.sm, backgroundColor: COLORS.secondaryLight, borderRadius: RADII.md },
  sentTag: { marginTop: SPACING.sm, fontSize: 12, color: COLORS.success, fontWeight: "700" },
  emailBlock: { marginTop: SPACING.lg, padding: SPACING.md, backgroundColor: COLORS.surface, borderRadius: RADII.lg, borderWidth: 1, borderColor: COLORS.border },
  emailLabel: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  emailInput: {
    flex: 1, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: RADII.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: 14, color: COLORS.textMain,
  },
  toast: { marginTop: SPACING.md, textAlign: "center", color: COLORS.success, fontWeight: "600" },
});
