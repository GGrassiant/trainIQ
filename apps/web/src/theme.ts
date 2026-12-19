import { colorsTuple, createTheme, type CSSVariablesResolver } from "@mantine/core";

export const theme = createTheme({
  primaryColor: "electric",
  colors: { electric: colorsTuple("var(--electric)") },
  fontFamily: "var(--body-font)",
  headings: { fontFamily: "var(--display-font)" },
  spacing: {
    xs: "var(--space-xs)",
    sm: "var(--space-sm)",
    md: "var(--space-md)",
    lg: "var(--space-lg)",
    xl: "var(--space-section)",
  },
  fontSizes: { sm: "var(--type-detail)" },
  radius: { lg: "var(--radius)" },
  white: "var(--on-electric)",
});

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    "--mantine-color-body": "var(--background)",
    "--mantine-color-text": "var(--text)",
    "--mantine-color-dimmed": "var(--muted)",
    "--mantine-color-disabled": "var(--background)",
    "--mantine-color-disabled-color": "var(--muted)",
    "--mantine-color-disabled-border": "var(--border)",
    // colorsTuple repeats the same shade, so the adjacent shade cannot distinguish hover.
    "--mantine-primary-color-filled-hover": "color-mix(in srgb, var(--electric), black 14%)",
  },
  light: { "--mantine-color-error": "var(--mantine-color-red-8)" },
  dark: { "--mantine-color-error": "var(--mantine-color-red-4)" },
});
