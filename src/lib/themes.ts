export interface BoardTheme {
  id: string;
  name: string;
  light: string;
  dark: string;
  coordLight: string;
  coordDark: string;
  premium?: boolean;
  /** Shop item id needed to use this theme. Missing on free themes. */
  shopId?: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  { id: 'wz-green', name: 'wz Tournament', light: '#eef0e6', dark: '#6f9a78', coordLight: '#6f9a78', coordDark: '#eef0e6' },
  { id: 'forest', name: 'Forest', light: '#edeed1', dark: '#779556', coordLight: '#779556', coordDark: '#edeed1' },
  { id: 'walnut', name: 'Walnut Wood', light: '#f0d9b5', dark: '#b58863', coordLight: '#b58863', coordDark: '#f0d9b5' },
  { id: 'classic-wood', name: 'Classic Wood', light: '#f5e6c8', dark: '#a06b46', coordLight: '#a06b46', coordDark: '#f5e6c8' },
  { id: 'ocean', name: 'Ocean Blue', light: '#dee7f2', dark: '#5d87b8', coordLight: '#5d87b8', coordDark: '#dee7f2' },
  { id: 'slate', name: 'Slate Grey', light: '#e5e7eb', dark: '#7b8494', coordLight: '#7b8494', coordDark: '#e5e7eb' },
  { id: 'charcoal', name: 'Dark Charcoal', light: '#9aa0a6', dark: '#4b5058', coordLight: '#d6d9dd', coordDark: '#282c31' },
  { id: 'ice', name: 'Ice', light: '#eaf2f5', dark: '#7fa6b8', coordLight: '#7fa6b8', coordDark: '#eaf2f5' },
  { id: 'royal-gold', name: 'Royal Gold', light: '#f7e8c3', dark: '#c0913a', coordLight: '#c0913a', coordDark: '#f7e8c3', premium: true, shopId: 'board:royal-gold' },
  { id: 'midnight', name: 'Midnight', light: '#4a5382', dark: '#232a4a', coordLight: '#c9d2ff', coordDark: '#232a4a', premium: true, shopId: 'board:midnight' },
  { id: 'sunset', name: 'Sunset', light: '#f6d7c4', dark: '#c9704f', coordLight: '#c9704f', coordDark: '#f6d7c4', premium: true, shopId: 'board:sunset' },
  { id: 'diamond', name: 'Diamond Frost', light: '#eaf7ff', dark: '#6fb7dd', coordLight: '#6fb7dd', coordDark: '#eaf7ff', premium: true, shopId: 'board:diamond' },
  { id: 'obsidian', name: 'Obsidian Gold', light: '#2e2e2e', dark: '#141414', coordLight: '#e0b04a', coordDark: '#e0b04a', premium: true, shopId: 'board:obsidian' },
];

/** True when the user can use a board theme. Free themes are always open. */
export function themeOwned(themeId: string, owned: string[]): boolean {
  const t = BOARD_THEMES.find((x) => x.id === themeId);
  if (!t || !t.shopId) return true;
  return owned.includes(t.shopId);
}

export const PIECE_SETS = [
  { id: 'cburnett', name: 'Classic', description: 'Clean, timeless silhouettes.' },
  { id: 'merida', name: 'Merida', description: 'Sharper, traditional tournament style.' },
  { id: 'alpha', name: 'Alpha', description: 'Bold and minimal.' },
] as const;

export function getBoardTheme(id: string): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}

export const ARROW_COLORS = [
  { id: 'brand', value: '#2e9e68', name: 'Green' },
  { id: 'gold', value: '#e0a526', name: 'Gold' },
  { id: 'blue', value: '#3a7bc4', name: 'Blue' },
  { id: 'red', value: '#d14a45', name: 'Red' },
  { id: 'purple', value: '#7a5bc7', name: 'Violet' },
];

export const AVATAR_COLORS = ['#1f925d', '#3a7bc4', '#d79a2b', '#7a5bc7', '#d14a45', '#0f8b8d', '#b5623c', '#52616b'];
