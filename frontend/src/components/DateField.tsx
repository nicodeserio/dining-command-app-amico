/**
 * DateField — campo data con calendario popup (formato GG/MM/AAAA).
 *
 * Internamente lavora con ISO (YYYY-MM-DD) per compatibilità con il backend,
 * ma mostra all'utente DD/MM/YYYY e apre un calendario in modal al tap.
 */
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Calendar, LocaleConfig } from "react-native-calendars";

import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";

// Configura italiano per il calendario
LocaleConfig.locales["it"] = {
  monthNames: [
    "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
    "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre",
  ],
  monthNamesShort: [
    "Gen", "Feb", "Mar", "Apr", "Mag", "Giu",
    "Lug", "Ago", "Set", "Ott", "Nov", "Dic",
  ],
  dayNames: ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"],
  dayNamesShort: ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"],
  today: "Oggi",
};
LocaleConfig.defaultLocale = "it";

export function isoToDisplay(iso: string): string {
  if (!iso || iso.length < 10) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export interface DateFieldProps {
  value: string; // ISO YYYY-MM-DD
  onChange: (iso: string) => void;
  testID?: string;
  label?: string;
  style?: any;
}

export function DateField({ value, onChange, testID, label, style }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const display = useMemo(() => isoToDisplay(value) || "—/—/—", [value]);

  const marked = useMemo(
    () => ({
      [value]: { selected: true, selectedColor: COLORS.primary },
    }),
    [value],
  );

  return (
    <View style={style}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TouchableOpacity
        testID={testID}
        style={styles.input}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
      >
        <Ionicons name="calendar-outline" size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
        <Text style={styles.inputText}>{display}</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Seleziona data</Text>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color={COLORS.textMain} />
              </TouchableOpacity>
            </View>
            <Calendar
              testID={testID ? `${testID}-calendar` : undefined}
              current={value || todayISO()}
              onDayPress={(d) => {
                onChange(d.dateString);
                setOpen(false);
              }}
              markedDates={marked}
              firstDay={1}
              enableSwipeMonths
              theme={{
                backgroundColor: "#fff",
                calendarBackground: "#fff",
                textSectionTitleColor: COLORS.textMuted,
                selectedDayBackgroundColor: COLORS.primary,
                selectedDayTextColor: "#fff",
                todayTextColor: COLORS.primary,
                dayTextColor: COLORS.textMain,
                textDisabledColor: "#cbd5e1",
                arrowColor: COLORS.primary,
                monthTextColor: COLORS.textMain,
                textMonthFontWeight: "700",
                textDayFontSize: 15,
                textMonthFontSize: 16,
                textDayHeaderFontSize: 12,
              }}
            />
            <View style={styles.cardFooter}>
              <TouchableOpacity
                onPress={() => {
                  onChange(todayISO());
                  setOpen(false);
                }}
                style={styles.todayBtn}
              >
                <Text style={styles.todayBtnTxt}>Oggi</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, color: COLORS.textMuted, fontWeight: "700", textTransform: "uppercase", marginBottom: 4 },
  input: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 12,
    minHeight: 44,
  },
  inputText: { fontSize: 14, color: COLORS.textMain, fontWeight: "600" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.md,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#fff",
    borderRadius: RADII.lg,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  cardTitle: { fontFamily: FONTS.heading, fontSize: 16, fontWeight: "700", color: COLORS.textMain },
  closeBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  cardFooter: {
    padding: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    alignItems: "center",
  },
  todayBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADII.full,
    backgroundColor: COLORS.primaryLight,
  },
  todayBtnTxt: { fontSize: 13, fontWeight: "700", color: COLORS.primary },
});
