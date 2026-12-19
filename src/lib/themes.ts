export interface BoardTheme {
  id: string;
  name: string;
  light: string;
  dark: string;
  coordLight: string;
  coordDark: string;
  premium?: boolean;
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
];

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
