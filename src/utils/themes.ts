import { ColorThemeId, ThemeMode } from '../types/study';

export interface ColorThemeOption {
  id: ColorThemeId;
  label: string;
  darkOnly?: boolean;
  /** Light (or dark-only) canvas preview color for meta theme-color */
  lightThemeColor: string;
  darkThemeColor: string;
}

export const DEFAULT_COLOR_THEME: ColorThemeId = 'paper';

export const COLOR_THEMES: ColorThemeOption[] = [
  {
    id: 'paper',
    label: 'Paper',
    lightThemeColor: '#1D4ED8',
    darkThemeColor: '#60A5FA',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    lightThemeColor: '#0369A1',
    darkThemeColor: '#38BDF8',
  },
  {
    id: 'forest',
    label: 'Forest',
    lightThemeColor: '#15803D',
    darkThemeColor: '#4ADE80',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    lightThemeColor: '#C2410C',
    darkThemeColor: '#FB923C',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    lightThemeColor: '#6D28D9',
    darkThemeColor: '#A78BFA',
  },
  {
    id: 'rose',
    label: 'Rose',
    lightThemeColor: '#BE123C',
    darkThemeColor: '#FB7185',
  },
  {
    id: 'mint',
    label: 'Mint',
    lightThemeColor: '#0F766E',
    darkThemeColor: '#2DD4BF',
  },
  {
    id: 'slate',
    label: 'Slate',
    lightThemeColor: '#334155',
    darkThemeColor: '#94A3B8',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    darkOnly: true,
    lightThemeColor: '#818CF8',
    darkThemeColor: '#818CF8',
  },
  {
    id: 'high-contrast',
    label: 'High Contrast',
    lightThemeColor: '#0000EE',
    darkThemeColor: '#8AB4FF',
  },
];

const VALID_THEME_IDS = new Set<string>(COLOR_THEMES.map((t) => t.id));

export function isValidColorTheme(value: unknown): value is ColorThemeId {
  return typeof value === 'string' && VALID_THEME_IDS.has(value);
}

export function getEffectiveThemeMode(
  colorTheme: ColorThemeId,
  mode: ThemeMode
): ThemeMode {
  return colorTheme === 'midnight' ? 'dark' : mode;
}

export function getMetaThemeColor(
  colorTheme: ColorThemeId,
  mode: ThemeMode
): string {
  const effective = getEffectiveThemeMode(colorTheme, mode);
  const found =
    COLOR_THEMES.find((t) => t.id === colorTheme) ?? COLOR_THEMES[0];
  return effective === 'dark' ? found.darkThemeColor : found.lightThemeColor;
}
