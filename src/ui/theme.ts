import { useColorScheme } from 'react-native';
import { useStore } from '../lib/store';

const light = {
  bg: '#ffffff', surface: '#f5f5f7', surfaceRaised: '#ffffff', surfaceHover: '#ececef', line: '#e6e6ea', lineStrong: '#86868b',
  ink: '#1d1d1f', inkMuted: '#63636a', primary: '#1d1d1f', onPrimary: '#ffffff', accent: '#0066cc',
  inverse: '#08090a', onInverse: '#f7f8f8', onInverseMuted: '#a1a1a6', accentInverse: '#6cb0ff',
  tintBlue: '#e8f1ff', tintGreen: '#eef5ea', tintSand: '#fbf3df',
  success: '#0b5c2e', successSoft: '#d3f1d3', warning: '#7a4b00', warningSoft: '#fcedc4', danger: '#b3201a', dangerSoft: '#fde5e3',
  badge: '#07458f', badgeSoft: '#d6e6ff',
};
const dark: typeof light = {
  bg: '#08090a', surface: '#111214', surfaceRaised: '#1a1b1e', surfaceHover: '#222327', line: '#ffffff14', lineStrong: '#6b6f78',
  ink: '#f7f8f8', inkMuted: '#9499a2', primary: '#f7f8f8', onPrimary: '#08090a', accent: '#6cb0ff',
  inverse: '#f5f5f7', onInverse: '#1d1d1f', onInverseMuted: '#63636a', accentInverse: '#0066cc',
  tintBlue: '#111d30', tintGreen: '#132119', tintSand: '#231e11',
  success: '#7bdca0', successSoft: '#12301f', warning: '#f2c66d', warningSoft: '#33270b', danger: '#ff938a', dangerSoft: '#38161a',
  badge: '#a9ccff', badgeSoft: '#14294a',
};

export type Theme = typeof light;
export type ThemeChoice = 'dark' | 'light' | 'system';
export type AccentKey = 'blue' | 'green' | 'orange' | 'pink' | 'purple';
export const ACCENTS: Record<AccentKey, { label: string; dark: string; light: string; onDark: string }> = {
  blue: { label: 'Blue', dark: '#0a84ff', light: '#0066cc', onDark: '#ffffff' },
  green: { label: 'Green', dark: '#30d158', light: '#1f8a3d', onDark: '#08090a' },
  orange: { label: 'Orange', dark: '#ff9f0a', light: '#c76e00', onDark: '#08090a' },
  pink: { label: 'Pink', dark: '#ff375f', light: '#d70f3a', onDark: '#ffffff' },
  purple: { label: 'Purple', dark: '#bf5af2', light: '#8e3fc4', onDark: '#ffffff' },
};

export function resolveDark(choice: ThemeChoice, system: 'light' | 'dark' | null | undefined): boolean {
  return choice === 'system' ? system === 'dark' : choice === 'dark';
}

export function makeTheme(isDark: boolean, accent: AccentKey): Theme {
  const base = isDark ? dark : light;
  const a = ACCENTS[accent];
  const color = isDark ? a.dark : a.light;
  return { ...base, accent: color, primary: color, onPrimary: isDark ? a.onDark : '#ffffff' };
}

export function useTheme(): Theme {
  const system = useColorScheme();
  const { state } = useStore();
  return makeTheme(resolveDark(state.theme, system), state.accent);
}

export const space = { gutter: 24, gap: 12, tile: 24 };
export const radius = { tile: 28, input: 12, pill: 999 };
export const font = { regular: 'GoogleSansFlex_400Regular', medium: 'GoogleSansFlex_500Medium', semi: 'GoogleSansFlex_600SemiBold' };
export const size = { key: 48, title: 32, tile: 24, body: 16, row: 14, meta: 12 };
