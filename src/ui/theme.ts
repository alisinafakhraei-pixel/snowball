import { useColorScheme } from 'react-native';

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
// Personal build: always the dark theme, so Safari's bars and the page match.
export const FORCE_DARK = true;
export const useTheme = (): Theme => {
  const scheme = useColorScheme();
  return FORCE_DARK || scheme === 'dark' ? dark : light;
};

export const space = { gutter: 24, gap: 12, tile: 24 };
export const radius = { tile: 28, input: 12, pill: 999 };
export const font = { regular: 'GoogleSansFlex_400Regular', medium: 'GoogleSansFlex_500Medium', semi: 'GoogleSansFlex_600SemiBold' };
export const size = { key: 48, title: 32, tile: 24, body: 16, row: 14, meta: 12 };
