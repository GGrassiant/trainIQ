import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import { brand, palettes } from './theme';

export function trainingPhilosophyTheme(dark: boolean) {
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  const palette = dark ? palettes.dark : palettes.light;
  return {
    ...base,
    roundness: 3,
    colors: {
      ...base.colors,
      primary: palette.accent,
      onPrimary: dark ? palette.background : brand.onElectric,
      background: palette.background,
      surface: palette.surface,
      surfaceVariant: palette.selected,
      onSurface: palette.text,
      onSurfaceVariant: palette.muted,
      outline: palette.muted,
      outlineVariant: palette.border,
    },
  };
}
