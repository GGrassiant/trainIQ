export type Palette = {
  background: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  selected: string;
};

const electric = '#3939E8';
const ink = '#17182B';
const white = '#FFFFFF';
const lightBackground = '#F8F8FA';

export const brand = {
  electric,
  lime: '#C5F078',
  magenta: '#DB4BC3',
  onElectric: white,
};

export const palettes = {
  light: {
    background: lightBackground,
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
    text: lightBackground,
    muted: '#B6B7CB',
    accent: '#ABABFF',
    selected: '#27274F',
  },
} satisfies Record<'light' | 'dark', Palette>;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  section: 24,
};

export const typeSize = {
  detail: 14,
  display: 32,
};

export const radii = {
  surface: 16,
};
