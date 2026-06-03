import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { Button, useT } from "@/src/ui";

export default function SuccessScreen() {
  const router = useRouter();
  const tt = useT();
  const params = useLocalSearchParams<{ id?: string; table?: string; room?: string }>();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <View style={styles.container}>
        <View style={styles.checkCircle} testID="success-check">
          <Ionicons name="checkmark" size={56} color="#fff" />
        </View>
        <Text style={styles.title}>{tt("confirm_title")}</Text>
        <Text style={styles.subtitle}>{tt("confirm_subtitle")}</Text>
        <View style={styles.summaryBox}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{tt("table_number")}</Text>
            <Text style={styles.rowValue} testID="success-table">{params.table || "-"}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{tt("room_number")}</Text>
            <Text style={styles.rowValue} testID="success-room">{params.room || "-"}</Text>
          </View>
          {params.id ? (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>ID</Text>
              <Text style={[styles.rowValue, { fontSize: 11 }]} testID="success-id">{String(params.id).slice(0, 8).toUpperCase()}</Text>
            </View>
          ) : null}
        </View>
        <Button
          testID="back-home-btn"
          label={tt("back_home")}
          onPress={() => router.replace("/")}
          fullWidth
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: SPACING.xl, gap: SPACING.md },
  checkCircle: {
    width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.success,
    alignItems: "center", justifyContent: "center", marginBottom: SPACING.md,
  },
  title: { fontFamily: FONTS.heading, fontSize: 28, fontWeight: "700", color: COLORS.textMain, textAlign: "center" },
  subtitle: { fontSize: 15, color: COLORS.textMuted, textAlign: "center", marginBottom: SPACING.lg },
  summaryBox: {
    alignSelf: "stretch", backgroundColor: COLORS.surface, borderRadius: RADII.lg,
    borderWidth: 1, borderColor: COLORS.border, padding: SPACING.md, marginBottom: SPACING.lg,
  },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  rowLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  rowValue: { color: COLORS.textMain, fontSize: 15, fontWeight: "700" },
});
