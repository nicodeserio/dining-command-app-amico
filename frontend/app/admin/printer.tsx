import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, getToken } from "@/src/api";
import { Button } from "@/src/ui";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; fg: string; label: string }> = {
    pending: { bg: "#FFF3CD", fg: "#856404", label: "in attesa" },
    in_progress: { bg: "#D1ECF1", fg: "#0C5460", label: "in stampa" },
    printed: { bg: "#D4EDDA", fg: "#155724", label: "stampato" },
    failed: { bg: "#F8D7DA", fg: "#721C24", label: "errore" },
  };
  const it = map[status] || { bg: "#eee", fg: "#333", label: status };
  return (
    <View style={[styles.badge, { backgroundColor: it.bg }]}>
      <Text style={[styles.badgeTxt, { color: it.fg }]}>{it.label}</Text>
    </View>
  );
}

export default function AdminPrinter() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [ip, setIp] = useState("");
  const [port, setPort] = useState("9100");
  const [copies, setCopies] = useState("2");
  const [enabled, setEnabled] = useState(false);
  const [bridgeToken, setBridgeToken] = useState("");
  const [status, setStatus] = useState<any>(null);
  const [showToken, setShowToken] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await api.getSettings();
      setIp(s.printer_ip || "");
      setPort(String(s.printer_port || 9100));
      setCopies(String(s.printer_copies || 2));
      setEnabled(!!s.printer_enabled);
      setBridgeToken(s.bridge_token || "");
      const st = await api.printStatus().catch(() => null);
      setStatus(st);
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
        const t = setInterval(load, 5000);
        return () => clearInterval(t);
      })();
    }, [load, router]),
  );

  const onSave = async () => {
    setSaving(true);
    try {
      await api.updateSettings({
        printer_ip: ip.trim(),
        printer_port: Math.max(1, Math.min(65535, parseInt(port, 10) || 9100)),
        printer_copies: Math.max(1, Math.min(5, parseInt(copies, 10) || 1)),
        printer_enabled: enabled,
      });
      Alert.alert("Impostazioni salvate", "La stampante è ora configurata.");
    } catch (e: any) {
      Alert.alert("Errore", String(e?.message || e));
    } finally {
      setSaving(false);
    }
  };

  const onTest = async () => {
    setTesting(true);
    try {
      const r = await api.testPrint();
      Alert.alert("Test inviato", `Stampa di test in coda (id: ${r.job_id.slice(0, 8)}…). Controlla la stampante.`);
      await load();
    } catch (e: any) {
      Alert.alert("Errore", String(e?.message || e));
    } finally {
      setTesting(false);
    }
  };

  const onCopyToken = async () => {
    await Clipboard.setStringAsync(bridgeToken);
    Alert.alert("Copiato", "Token bridge negli appunti");
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={COLORS.textMain} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Stampante</Text>
          <Text style={styles.sub}>Configurazione stampa automatica</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: 60 }}>
        {/* Toggle abilitato */}
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Stampa automatica</Text>
              <Text style={styles.cardSub}>
                {enabled ? "Attiva — ogni comanda verrà stampata in cucina" : "Disattivata — nessuna stampa"}
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={setEnabled}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
            />
          </View>
        </View>

        {/* IP / Porta / Copie */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Stampante di rete</Text>
          <View style={{ height: SPACING.sm }} />
          <Text style={styles.label}>IP statico</Text>
          <TextInput
            style={styles.input}
            value={ip}
            onChangeText={setIp}
            placeholder="192.168.1.9"
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
          />
          <View style={{ height: SPACING.sm }} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Porta TCP</Text>
              <TextInput
                style={styles.input}
                value={port}
                onChangeText={setPort}
                keyboardType="number-pad"
                placeholder="9100"
              />
            </View>
            <View style={{ width: SPACING.md }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Copie per comanda</Text>
              <TextInput
                style={styles.input}
                value={copies}
                onChangeText={setCopies}
                keyboardType="number-pad"
                placeholder="2"
              />
            </View>
          </View>
          <Text style={styles.hint}>
            Modelli supportati: Xprinter POS-80, Epson TM-U220, Epson TM-T20III, qualsiasi stampante ESC/POS in LAN.
          </Text>
        </View>

        <Button label={saving ? "Salvataggio…" : "Salva impostazioni"} onPress={onSave} loading={saving} fullWidth />
        <View style={{ height: SPACING.sm }} />
        <Button label={testing ? "Invio…" : "🖨  Stampa di test"} onPress={onTest} loading={testing} fullWidth variant="ghost" />

        {/* Status */}
        <View style={[styles.card, { marginTop: SPACING.lg }]}>
          <Text style={styles.cardTitle}>Stato coda stampa</Text>
          <View style={{ flexDirection: "row", marginTop: SPACING.sm, gap: SPACING.sm }}>
            <View style={[styles.kpi, { backgroundColor: "#FFF3CD" }]}>
              <Text style={styles.kpiVal}>{status?.pending ?? 0}</Text>
              <Text style={styles.kpiLbl}>In attesa</Text>
            </View>
            <View style={[styles.kpi, { backgroundColor: "#D1ECF1" }]}>
              <Text style={styles.kpiVal}>{status?.in_progress ?? 0}</Text>
              <Text style={styles.kpiLbl}>In stampa</Text>
            </View>
            <View style={[styles.kpi, { backgroundColor: "#F8D7DA" }]}>
              <Text style={styles.kpiVal}>{status?.failed ?? 0}</Text>
              <Text style={styles.kpiLbl}>Errore</Text>
            </View>
          </View>
          {status?.last_printed ? (
            <Text style={styles.kpiLastTxt}>
              Ultima stampa: {new Date(status.last_printed.printed_at).toLocaleString("it-IT")} ({status.last_printed.kind})
            </Text>
          ) : (
            <Text style={styles.kpiLastTxt}>Nessuna stampa ancora effettuata.</Text>
          )}
          {status?.last_failed ? (
            <Text style={[styles.kpiLastTxt, { color: COLORS.error }]}>
              Ultimo errore: {status.last_failed.last_error || "—"}
            </Text>
          ) : null}
        </View>

        {/* Recent jobs */}
        {status?.recent?.length ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Ultimi 10 lavori</Text>
            {status.recent.map((j: any) => (
              <View key={j.id} style={styles.jobRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.jobKind}>{j.kind} · {j.id.slice(0, 8)}</Text>
                  <Text style={styles.jobTime}>{new Date(j.created_at).toLocaleString("it-IT")}{j.tries > 1 ? ` · tent. ${j.tries}` : ""}</Text>
                  {j.last_error ? <Text style={styles.jobErr}>{j.last_error}</Text> : null}
                </View>
                <StatusBadge status={j.status} />
              </View>
            ))}
          </View>
        ) : null}

        {/* Bridge token */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Token bridge</Text>
          <Text style={styles.cardSub}>
            Inseriscilo nel file di configurazione del bridge sul PC del ristorante.
            Mantienilo segreto: chi lo possiede può ricevere le comande.
          </Text>
          <View style={[styles.row, { marginTop: SPACING.sm }]}>
            <View style={[styles.tokenBox, { flex: 1 }]}>
              <Text style={styles.tokenTxt} selectable>
                {showToken ? bridgeToken : "•".repeat(Math.min(32, bridgeToken.length))}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setShowToken((v) => !v)} style={styles.tokenBtn}>
              <Ionicons name={showToken ? "eye-off-outline" : "eye-outline"} size={18} color={COLORS.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={onCopyToken} style={styles.tokenBtn}>
              <Ionicons name="copy-outline" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: COLORS.secondaryLight, borderColor: COLORS.secondary }]}>
          <View style={styles.row}>
            <Ionicons name="information-circle" size={22} color={COLORS.secondary} />
            <View style={{ flex: 1, marginLeft: SPACING.sm }}>
              <Text style={[styles.cardTitle, { color: COLORS.secondary }]}>Come funziona</Text>
              <Text style={styles.cardSub}>
                Il PC del ristorante avvia il "bridge" (file scaricabile). Ogni 3 secondi controlla se ci sono comande nuove e le stampa sulla {`Xprinter`} via LAN.
                Quando la stampante è spenta, gli ordini si accodano e partono al riavvio.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: SPACING.sm,
  },
  iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: FONTS.heading, fontSize: 20, fontWeight: "700", color: COLORS.textMain },
  sub: { fontSize: 12, color: COLORS.textMuted },
  card: {
    backgroundColor: COLORS.surface, borderRadius: RADII.lg,
    borderWidth: 1, borderColor: COLORS.border,
    padding: SPACING.md, marginBottom: SPACING.md,
  },
  cardTitle: { fontFamily: FONTS.heading, fontSize: 16, fontWeight: "700", color: COLORS.textMain },
  cardSub: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  label: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted, textTransform: "uppercase", marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surface, borderRadius: RADII.md,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: SPACING.md, paddingVertical: 12,
    fontSize: 15, color: COLORS.textMain,
  },
  hint: { fontSize: 11, color: COLORS.textMuted, marginTop: SPACING.sm, fontStyle: "italic" },
  row: { flexDirection: "row", alignItems: "center" },
  kpi: { flex: 1, padding: SPACING.sm, borderRadius: RADII.md, alignItems: "center" },
  kpiVal: { fontSize: 24, fontWeight: "800", color: COLORS.textMain },
  kpiLbl: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", color: COLORS.textMuted, marginTop: 2 },
  kpiLastTxt: { fontSize: 12, color: COLORS.textMuted, marginTop: SPACING.sm },
  jobRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border,
    marginTop: SPACING.xs,
  },
  jobKind: { fontSize: 13, fontWeight: "700", color: COLORS.textMain, textTransform: "capitalize" },
  jobTime: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  jobErr: { fontSize: 11, color: COLORS.error, marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  badgeTxt: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  tokenBox: { backgroundColor: COLORS.background, borderRadius: RADII.md, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  tokenTxt: { fontFamily: "monospace", fontSize: 12, color: COLORS.textMain },
  tokenBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", marginLeft: 4 },
});
