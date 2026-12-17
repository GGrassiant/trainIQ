const electric = '#3939E8';
const ink = '#17182B';
const white = '#FFFFFF';

export const brand = {
  electric,
  lime: '#C5F078',
  magenta: '#DB4BC3',
  onElectric: white,
};

export const palettes = {
  light: {
    background: '#F8F8FA',
    surface: white,
    border: '#E4E5EF',
    text: ink,
    muted: '#686879',
    accent: electric,
    selected: '#EEEEFF',
  },
  dark: {
    background: '#10111E',
    surface: ink,
    border: '#34354C',
    text: '#F8F8FA',
    muted: '#B6B7CB',
    accent: '#ABABFF',
    selected: '#27274F',
  },
};

export type Palette = (typeof palettes)['light'];

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  page: 20,
  section: 24,
};

export const typeSize = {
  label: 13,
  detail: 14,
  body: 16,
  heading: 22,
  display: 32,
};

export const surfaceRadius = 16;
