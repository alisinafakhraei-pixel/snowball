import { Redirect, Tabs } from 'expo-router';
import { useStore } from '../../lib/store';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from '../../ui/kit';
import { radius, useTheme } from '../../ui/theme';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';

const SHOWN = [['home', 'Home'], ['savings', 'Savings'], ['spending', 'Spending'], ['coach', 'Coach'], ['ask', 'Ask']] as const;

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const activeName = state.routes[state.index].name;
  const parent: Record<string, string> = { investments: 'savings', category: 'spending', settings: 'home', import: 'home', analyzing: 'home', result: 'home' };
  const current = parent[activeName] ?? activeName;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(ins.bottom, 12) + 20, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', backgroundColor: t.surfaceRaised, borderRadius: radius.pill, padding: 5, gap: 2, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, elevation: 8 }}>
        {SHOWN.map(([name, label]) => {
          const on = current === name;
          return (
            <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { const rt = state.routes.find((x) => x.name === name); if (rt) navigateToTab(rt.key); }}
              style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 12, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? t.surfaceHover : 'transparent' }}>
              <T v="row" weight="medium" color={on ? t.ink : t.inkMuted}>{label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { ready, mode } = useStore();
  if (ready && mode === 'none') return <Redirect href="/login" />;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      {SHOWN.map(([name]) => <Tabs.Screen key={name} name={name} />)}
      {['investments', 'category', 'settings', 'import', 'analyzing', 'result'].map((n) => <Tabs.Screen key={n} name={n} options={{ href: null }} />)}
    </Tabs>
  );
}
void Platform;
