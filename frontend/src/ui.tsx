/**
 * Small reusable UI atoms — language switcher, allergen badge, primary button.
 */
import React from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Lang, LANGUAGES, t } from "@/src/i18n";
import { useLang } from "@/src/lang-context";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";

export function LangSwitcher() {
  const { lang, setLang } = useLang();
  return (
    <View style={styles.langRow} testID="lang-switcher">
      {LANGUAGES.map((l) => {
        const active = l.code === lang;
        return (
          <TouchableOpacity
            key={l.code}
            testID={`lang-btn-${l.code}`}
            onPress={() => setLang(l.code)}
            style={[styles.langBtn, active && styles.langBtnActive]}
          >
            <Text style={[styles.langTxt, active && styles.langTxtActive]}>{l.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function AllergenBadge({ code }: { code: string }) {
  return (
    <View style={styles.allergen} testID={`allergen-${code}`}>
      <Text style={styles.allergenTxt}>{code}</Text>
    </View>
  );
}

type ButtonProps = {
  onPress: () => void;
  label: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  fullWidth?: boolean;
};

export function Button({
  onPress,
  label,
  variant = "primary",
  loading,
  disabled,
  testID,
  fullWidth,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const style =
    variant === "primary"
      ? styles.btnPrimary
      : variant === "secondary"
        ? styles.btnSecondary
        : variant === "danger"
          ? styles.btnDanger
          : styles.btnGhost;
  const textStyle =
    variant === "primary" || variant === "danger"
      ? styles.btnTxtOnDark
      : styles.btnTxtOnLight;
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
      style={[styles.btnBase, style, fullWidth && { alignSelf: "stretch" }, isDisabled && { opacity: 0.5 }]}
    >
      {loading ? <ActivityIndicator color={variant === "primary" || variant === "danger" ? "#fff" : COLORS.primary} /> : <Text style={textStyle}>{label}</Text>}
    </TouchableOpacity>
  );
}

type FieldProps = {
  label: string;
  children: React.ReactNode;
  required?: boolean;
};
export function Field({ label, children, required }: FieldProps) {
  return (
    <View style={{ marginBottom: SPACING.md }}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? " *" : ""}
      </Text>
      {children}
    </View>
  );
}

export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View>
      <Text style={styles.title} testID="screen-title">{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function useT() {
  const { lang } = useLang();
  return (key: Parameters<typeof t>[0]) => t(key, lang);
}

export function pickLocale<T extends { it: string; en: string; de: string }>(
  obj: T | undefined,
  lang: Lang,
): string {
  if (!obj) return "";
  return obj[lang] ?? obj.it ?? "";
}

const styles = StyleSheet.create({
  langRow: { flexDirection: "row", gap: SPACING.xs },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  langBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  langTxt: { color: COLORS.textMuted, fontWeight: "600", fontSize: 12 },
  langTxtActive: { color: "#fff" },
  allergen: {
    backgroundColor: COLORS.secondaryLight,
    borderColor: COLORS.secondary,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 4,
    marginTop: 4,
  },
  allergenTxt: { fontSize: 10, color: COLORS.secondary, fontWeight: "700" },
  btnBase: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnSecondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: COLORS.primary },
  btnDanger: { backgroundColor: COLORS.error },
  btnGhost: { backgroundColor: "transparent" },
  btnTxtOnDark: { color: "#fff", fontWeight: "700", fontSize: 15 },
  btnTxtOnLight: { color: COLORS.primary, fontWeight: "700", fontSize: 15 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: COLORS.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: "700", color: COLORS.textMain, fontFamily: FONTS.heading },
  subtitle: { fontSize: 14, color: COLORS.textMuted, marginTop: 4 },
});
