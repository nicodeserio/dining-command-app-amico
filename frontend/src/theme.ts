/**
 * Centralized theme constants from design_guidelines.json
 */
export const COLORS = {
  primary: "#2C5234",
  primaryLight: "#E9F0EB",
  secondary: "#D26046",
  secondaryLight: "#FBEAE7",
  background: "#FDFBF7",
  surface: "#FFFFFF",
  textMain: "#1A1C19",
  textMuted: "#6B7068",
  border: "#E1E3DF",
  error: "#B00020",
  success: "#388E3C",
  warning: "#F57C00",
} as const;

export const SPACING = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const RADII = { sm: 4, md: 8, lg: 12, xl: 24, full: 9999 } as const;

export const FONTS = {
  heading: "Playfair Display, Georgia, serif",
  body: "Manrope, -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
} as const;
