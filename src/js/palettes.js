/**
 * Curated 10-palette botanical color system.
 * Each palette defines canvas colors and high-contrast floating UI tokens.
 */
export const PALETTES = [
  {
    id: 'rose-noir',
    name: 'Rose noir',
    bg: '#09090b',
    text: '#f8fafc',
    stem: '#2563eb',
    flower: '#ff4224',
    flowerDetail: '#ffd4cc',
    butterfly: '#ffffff',
    butterflyAccent: '#ff4224',
    isLight: false
  },
  {
    id: 'paper',
    name: 'Paper',
    bg: '#f5f2eb',
    text: '#18181b',
    stem: '#2563eb',
    flower: '#f04e23',
    flowerDetail: '#fff1eb',
    butterfly: '#18181b',
    butterflyAccent: '#f04e23',
    isLight: true
  },
  {
    id: 'midnight',
    name: 'Midnight',
    bg: '#0b132b',
    text: '#f8fafc',
    stem: '#60a5fa',
    flower: '#fb7185',
    flowerDetail: '#ffe4e6',
    butterfly: '#f8fafc',
    butterflyAccent: '#fb7185',
    isLight: false
  },
  {
    id: 'citrus',
    name: 'Citrus',
    bg: '#1c2a1b',
    text: '#fefce8',
    stem: '#4ade80',
    flower: '#fb923c',
    flowerDetail: '#ffedd5',
    butterfly: '#fefce8',
    butterflyAccent: '#fb923c',
    isLight: false
  },
  {
    id: 'orchid',
    name: 'Orchid',
    bg: '#1f0b29',
    text: '#fdf4ff',
    stem: '#2dd4bf',
    flower: '#e879f9',
    flowerDetail: '#fae8ff',
    butterfly: '#fdf4ff',
    butterflyAccent: '#e879f9',
    isLight: false
  },
  {
    id: 'moss',
    name: 'Moss',
    bg: '#0d2622',
    text: '#f0fdf4',
    stem: '#6ee7b7',
    flower: '#f9a8d4',
    flowerDetail: '#fce7f3',
    butterfly: '#f0fdf4',
    butterflyAccent: '#f9a8d4',
    isLight: false
  },
  {
    id: 'tomato',
    name: 'Tomato',
    bg: '#dc2626',
    text: '#111111',
    stem: '#18181b',
    flower: '#ffffff',
    flowerDetail: '#fecaca',
    butterfly: '#111111',
    butterflyAccent: '#ffffff',
    isLight: false
  },
  {
    id: 'butter',
    name: 'Butter',
    bg: '#fef3c7',
    text: '#1c1917',
    stem: '#15803d',
    flower: '#dc2626',
    flowerDetail: '#fee2e2',
    butterfly: '#1c1917',
    butterflyAccent: '#dc2626',
    isLight: true
  },
  {
    id: 'blush',
    name: 'Blush',
    bg: '#fce7f3',
    text: '#1f1620',
    stem: '#475569',
    flower: '#be123c',
    flowerDetail: '#ffe4e6',
    butterfly: '#1f1620',
    butterflyAccent: '#be123c',
    isLight: true
  },
  {
    id: 'mono',
    name: 'Mono',
    bg: '#000000',
    text: '#ffffff',
    stem: '#71717a',
    flower: '#ffffff',
    flowerDetail: '#27272a',
    butterfly: '#ffffff',
    butterflyAccent: '#a1a1aa',
    isLight: false
  }
];

export function applyPaletteTokens(palette) {
  const root = document.documentElement.style;
  root.setProperty('--bg-color', palette.bg);
  root.setProperty('--text-color', palette.text);
  root.setProperty('--stem-color', palette.stem);
  root.setProperty('--flower-color', palette.flower);
  root.setProperty('--flower-detail', palette.flowerDetail);

  if (palette.isLight) {
    root.setProperty('--ui-bg', 'rgba(255, 255, 255, 0.72)');
    root.setProperty('--ui-bg-hover', 'rgba(255, 255, 255, 0.92)');
    root.setProperty('--ui-text', '#18181b');
    root.setProperty('--ui-muted', '#52525b');
    root.setProperty('--ui-border', 'rgba(24, 24, 27, 0.14)');
    root.setProperty('--ui-pill-active-bg', '#18181b');
    root.setProperty('--ui-pill-active-text', '#ffffff');
  } else {
    root.setProperty('--ui-bg', 'rgba(18, 18, 22, 0.72)');
    root.setProperty('--ui-bg-hover', 'rgba(36, 36, 44, 0.92)');
    root.setProperty('--ui-text', '#f4f4f5');
    root.setProperty('--ui-muted', '#a1a1aa');
    root.setProperty('--ui-border', 'rgba(255, 255, 255, 0.16)');
    root.setProperty('--ui-pill-active-bg', '#ffffff');
    root.setProperty('--ui-pill-active-text', '#09090b');
  }
}
