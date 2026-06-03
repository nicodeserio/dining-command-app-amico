import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, getToken, setToken } from "@/src/api";
import { COLORS, FONTS, RADII, SPACING } from "@/src/theme";
import { Button, Field, useT } from "@/src/ui";

export default function AdminLogin() {
  const router = useRouter();
  const tt = useT();
  const [email, setEmail] = useState("admin@hotel.com");
  const [password, setPassword] = useState("admin123");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const tok = await getToken();
      if (tok) router.replace("/admin");
    })();
  }, []);

  const submit = async () => {
    setErr(null);
    setLoading(true);
    try {
      const res = await api.login(email.trim(), password);
      await setToken(res.access_token);
      router.replace("/admin");
    } catch (e: any) {
      setErr(tt("login_error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.root}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View style={styles.headerBar}>
          <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
          </TouchableOpacity>
        </View>
        <View style={styles.center}>
          <View style={styles.logoCircle}>
            <Ionicons name="restaurant" size={36} color={COLORS.primary} />
          </View>
          <Text style={styles.brand}>Hotel Delfino</Text>
          <Text style={styles.subtitle}>{tt("staff_access")}</Text>

          <View style={styles.form}>
            <Field label={tt("email")} required>
              <TextInput
                testID="login-email"
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholderTextColor={COLORS.textMuted}
              />
            </Field>
            <Field label={tt("password")} required>
              <TextInput
                testID="login-password"
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholderTextColor={COLORS.textMuted}
              />
            </Field>
            {err ? <Text style={styles.err} testID="login-error">{err}</Text> : null}
            <Button
              testID="login-submit-btn"
              label={tt("sign_in")}
              onPress={submit}
              loading={loading}
              fullWidth
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  headerBar: { paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: SPACING.xl },
  logoCircle: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.primaryLight,
    alignItems: "center", justifyContent: "center", marginBottom: SPACING.md,
  },
  brand: { fontFamily: FONTS.heading, fontSize: 30, fontWeight: "700", color: COLORS.textMain },
  subtitle: { color: COLORS.textMuted, marginTop: 4, marginBottom: SPACING.xl, fontSize: 14 },
  form: { alignSelf: "stretch" },
  input: {
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: RADII.md, paddingHorizontal: SPACING.md, paddingVertical: 12,
    fontSize: 15, color: COLORS.textMain,
  },
  err: { color: COLORS.error, marginBottom: SPACING.sm, textAlign: "center", fontWeight: "600" },
});
