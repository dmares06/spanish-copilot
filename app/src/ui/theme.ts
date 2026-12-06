/** Colors, spacing and type used across the app. */
export const color = {
  bg: '#FFF8F0',
  card: '#FFFFFF',
  ink: '#1F1B16',
  muted: '#7A7067',
  line: '#EFE4D6',
  brand: '#FF5A36',
  brandSoft: '#FFE7DF',
  good: '#159A66',
  goodSoft: '#DDF5EA',
  warnSoft: '#FFF1CC',
  warn: '#8A5A00',
  gold: '#FFB800',
  bad: '#C8321E',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

/** A category's tint: pass the hue from the catalog. */
export const tint = (hue: number, lightness = 92) => `hsl(${hue}, 85%, ${lightness}%)`;
export const tintInk = (hue: number) => `hsl(${hue}, 60%, 30%)`;

export const shadow = {
  shadowColor: '#5B3A1A',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};
