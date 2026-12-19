import {
  radii,
  spacing as sharedSpacing,
  typeSize as sharedTypeSize,
} from '@trainiq/design-tokens';

export { brand, palettes, type Palette } from '@trainiq/design-tokens';

export const spacing = {
  ...sharedSpacing,
  page: 20,
};

export const typeSize = {
  ...sharedTypeSize,
  label: 13,
  body: 16,
  heading: 22,
};

export const surfaceRadius = radii.surface;
