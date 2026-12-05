import { GoogleSansFlex_400Regular, GoogleSansFlex_500Medium, GoogleSansFlex_600SemiBold, useFonts } from '@expo-google-fonts/google-sans-flex';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider } from '../lib/store';
import { makeTheme, resolveDark } from '../ui/theme';
import { useStore } from '../lib/store';

function Shell() {
  const system = useColorScheme();
  const { state } = useStore();
  const dark = resolveDark(state.theme, system);
  const bgColor = makeTheme(dark, state.accent).bg;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    // Safari colours its top and bottom bars from the page and theme colour.
    const bg = bgColor;
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    const set = (name: string, content: string) => {
      let m = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!m) { m = document.createElement('meta'); m.name = name; document.head.appendChild(m); }
      m.content = content;
    };
    set('theme-color', bg);
    set('color-scheme', dark ? 'dark' : 'light');
    set('apple-mobile-web-app-status-bar-style', 'black');
    set('apple-mobile-web-app-capable', 'yes');
    set('apple-mobile-web-app-status-bar-style', 'black');
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp && !vp.getAttribute('content')?.includes('viewport-fit')) vp.setAttribute('content', vp.getAttribute('content') + ', viewport-fit=cover');
  }, [dark, bgColor]);
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: bgColor } }} />
    </>
  );
}

export default function Root() {
  const [loaded] = useFonts({ GoogleSansFlex_400Regular, GoogleSansFlex_500Medium, GoogleSansFlex_600SemiBold });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
