import React from 'react';
import { Modal, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View, type TextStyle, type ViewStyle, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { font, radius, size, space, useTheme } from './theme';
import { useStore } from '../lib/store';
import { toman } from '../lib/numbers';
import { monthLabel, addMonths, monthName, currentMonth, monthIndex } from '../lib/dates';
import type { MonthKey as MonthKeyT } from '../lib/types';
import { monthsWithData } from '../lib/summary';

type Variant = 'key' | 'title' | 'tile' | 'body' | 'row' | 'meta';
export function T({ v = 'body', muted, weight, color, style, children, ...rest }: { v?: Variant; muted?: boolean; weight?: 'regular' | 'medium' | 'semi'; color?: string; style?: TextStyle; children: React.ReactNode } & Omit<React.ComponentProps<typeof Text>, 'style'>) {
  const t = useTheme();
  const fs = { key: size.key, title: size.title, tile: size.tile, body: size.body, row: size.row, meta: size.meta }[v];
  const w = weight ?? (v === 'key' || v === 'title' || v === 'tile' ? 'medium' : 'regular');
  return <Text {...rest} style={[{ color: color ?? (muted ? t.inkMuted : t.ink), fontSize: fs, fontFamily: font[w === 'regular' ? 'regular' : w === 'medium' ? 'medium' : 'semi'], lineHeight: Math.round(fs * 1.3) }, style]}>{children}</Text>;
}

export function Screen({ children, scroll = true, pad = true }: { children: React.ReactNode; scroll?: boolean; pad?: boolean }) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const { sync, mode } = useStore();
  const [pull, setPull] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const startY = React.useRef<number | null>(null);
  const atTop = React.useRef(true);
  const inner = { paddingHorizontal: pad ? space.gutter : 0, paddingTop: ins.top + 48, paddingBottom: 160 + ins.bottom, gap: space.gap, width: '100%', maxWidth: 560, alignSelf: 'center' } as ViewStyle;
  if (!scroll) return <View style={{ flex: 1, backgroundColor: t.bg }}><View style={inner}>{children}</View></View>;
  const refresh = async () => {
    if (busy || mode === 'none') return;
    setBusy(true);
    await sync();
    setBusy(false);
  };
  const THRESHOLD = 70;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: ins.top + 4, left: 0, right: 0, alignItems: 'center', zIndex: 5, opacity: busy ? 1 : Math.min(pull / THRESHOLD, 1) }}>
        <View style={{ backgroundColor: t.surfaceRaised, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 6 }}>
          <T v="meta" weight="medium">{busy ? 'Refreshing' : pull >= THRESHOLD ? 'Release to refresh' : 'Pull to refresh'}</T>
        </View>
      </View>
      <ScrollView
        scrollEventThrottle={16}
        onScroll={(e) => { atTop.current = e.nativeEvent.contentOffset.y <= 0; }}
        refreshControl={Platform.OS === 'web' ? undefined : <RefreshControl refreshing={busy} onRefresh={refresh} tintColor={t.accent} />}
        onTouchStart={(e) => { startY.current = atTop.current ? e.nativeEvent.pageY : null; }}
        onTouchMove={(e) => {
          if (Platform.OS !== 'web' || startY.current === null) return;
          const dy = e.nativeEvent.pageY - startY.current;
          setPull(dy > 0 && atTop.current ? Math.min(dy * 0.5, 110) : 0);
        }}
        onTouchEnd={() => {
          if (Platform.OS === 'web' && pull >= THRESHOLD) refresh();
          startY.current = null;
          setPull(0);
        }}
        contentContainerStyle={inner}>
        <View style={{ transform: [{ translateY: Platform.OS === 'web' ? pull : 0 }], gap: space.gap }}>{children}</View>
      </ScrollView>
    </View>
  );
}

type Tone = 'surface' | 'blue' | 'green' | 'sand' | 'inverse';
export function Tile({ tone = 'surface', children, style, onPress }: { tone?: Tone; children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const t = useTheme();
  const bg = { surface: t.surface, blue: t.tintBlue, green: t.tintGreen, sand: t.tintSand, inverse: t.inverse }[tone];
  const s: ViewStyle = { backgroundColor: bg, borderRadius: radius.tile, padding: space.tile, gap: 8 };
  if (onPress) return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.85 }, style]}>{children}</Pressable>;
  return <View style={[s, style]}>{children}</View>;
}

export function Button({ label, onPress, kind = 'primary', disabled, busy }: { label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; busy?: boolean }) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.primary : 'transparent';
  const fg = kind === 'primary' ? t.onPrimary : kind === 'danger' ? t.danger : t.ink;
  return (
    <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 48, borderRadius: radius.pill, backgroundColor: bg, borderWidth: kind === 'primary' ? 0 : 1, borderColor: kind === 'danger' ? t.danger : t.lineStrong, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 })}>
      <T weight="medium" color={fg}>{busy ? 'Working' : label}</T>
    </Pressable>
  );
}

export function LinkText({ label, onPress, inverse }: { label: string; onPress: () => void; inverse?: boolean }) {
  const t = useTheme();
  return <Pressable accessibilityRole="link" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}><T color={inverse ? t.accentInverse : t.accent} weight="medium">{label}</T></Pressable>;
}

export function Field(props: TextInputProps & { label: string; error?: string }) {
  const t = useTheme();
  const { label, error, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      <T v="row" muted>{label}</T>
      <TextInput {...rest} placeholderTextColor={t.inkMuted} autoCapitalize="none" autoCorrect={false}
        style={{ minHeight: 48, borderRadius: radius.input, borderWidth: 1, borderColor: error ? t.danger : t.lineStrong, paddingHorizontal: 14, color: t.ink, fontFamily: font.regular, fontSize: size.body }} />
      {error ? <T v="row" color={t.danger}>{error}</T> : null}
    </View>
  );
}

export function Badge({ label, tone }: { label: string; tone: 'success' | 'warning' | 'danger' | 'accent' }) {
  const t = useTheme();
  const m = { success: [t.success, t.successSoft], warning: [t.warning, t.warningSoft], danger: [t.danger, t.dangerSoft], accent: [t.badge, t.badgeSoft] }[tone];
  return <View style={{ alignSelf: 'flex-start', borderRadius: radius.pill, backgroundColor: m[1], paddingHorizontal: 12, paddingVertical: 4 }}><T v="meta" weight="medium" color={m[0]}>{label}</T></View>;
}

export function Segmented<K extends string>({ value, options, onChange }: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: t.surface, borderRadius: radius.pill, padding: 4, alignSelf: 'flex-start' }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.key)}
            style={{ minHeight: 36, minWidth: 44, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center', backgroundColor: on ? t.surfaceRaised : 'transparent' }}>
            <T v="row" weight="medium" color={on ? t.ink : t.inkMuted}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Hidden for now: this sheet keeps monthly totals by calendar month, so only the Gregorian view is right. */
const HIDE_CALENDAR_TOGGLE = true;
export function CalendarToggle() {
  const { state, update } = useStore();
  if (HIDE_CALENDAR_TOGGLE) return null;
  return <Segmented value={state.calendar} onChange={(k) => update({ calendar: k })} options={[{ key: 'persian', label: 'Persian' }, { key: 'gregorian', label: 'Gregorian' }]} />;
}

export function Bar({ ratio, color }: { ratio: number; color?: string }) {
  const t = useTheme();
  return <View style={{ height: 8, borderRadius: 4, backgroundColor: t.surfaceHover, overflow: 'hidden' }}><View style={{ height: 8, width: `${Math.round(ratio * 100)}%`, backgroundColor: color ?? t.accent, borderRadius: 4 }} /></View>;
}

export function Row({ left, right, sub, onPress }: { left: string; right?: string; sub?: string; onPress?: () => void }) {
  const t = useTheme();
  const body = (
    <View style={{ minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: t.line, paddingVertical: 8 }}>
      <View style={{ flex: 1 }}><T v="row">{left}</T>{sub ? <T v="meta" muted>{sub}</T> : null}</View>
      {right ? <T v="row" weight="medium">{right}</T> : null}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress}>{body}</Pressable> : body;
}

/** Tap the month to pick from every month that has data, newest first. */
export function MonthSwitcher() {
  const { state, month, setMonth } = useStore();
  const t = useTheme();
  const [open, setOpen] = React.useState(false);
  const cal = state.calendar;
  const now = currentMonth(cal);
  const first = monthsWithData(state.entries, cal)[0];
  const list: MonthKeyT[] = [];
  const start = first && monthIndex(first) < monthIndex(now) ? first : addMonths(now, -11);
  for (let k = now; monthIndex(k) >= monthIndex(start) && list.length < 120; k = addMonths(k, -1)) list.push(k);
  return (
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose month" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
        style={{ minHeight: 52, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, borderRadius: radius.pill, backgroundColor: t.surface }}>
        <T weight="medium">{monthLabel(cal, month)}</T>
        <T v="row" muted>{open ? 'Close' : 'Change'}</T>
      </Pressable>
      {open ? (
        <ScrollView style={{ maxHeight: 300, backgroundColor: t.surface, borderRadius: radius.input }} nestedScrollEnabled>
          {list.map((k) => {
            const on = monthIndex(k) === monthIndex(month);
            return (
              <Pressable key={monthIndex(k)} accessibilityRole="button" onPress={() => { setMonth(k); setOpen(false); }}
                style={{ minHeight: 44, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: on ? t.surfaceHover : 'transparent' }}>
                <T weight={on ? 'medium' : 'regular'}>{monthLabel(cal, k)}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

export function Header({ title, back }: { title: string; back?: boolean }) {
  const r = useRouter();
  return (
    <View style={{ gap: 4 }}>
      {back ? <LinkText label="Back" onPress={() => (r.canGoBack() ? r.back() : r.replace('/'))} /> : null}
      <T v="title" accessibilityRole="header">{title}</T>
    </View>
  );
}

export function Notice({ tone, title, body }: { tone: 'warning' | 'danger' | 'accent'; title: string; body?: string }) {
  const t = useTheme();
  const c = { warning: [t.warning, t.warningSoft], danger: [t.danger, t.dangerSoft], accent: [t.badge, t.badgeSoft] }[tone];
  return <View style={{ backgroundColor: c[1], borderRadius: radius.input, padding: 16, gap: 4 }}><T weight="medium" color={c[0]}>{title}</T>{body ? <T v="row" color={c[0]}>{body}</T> : null}</View>;
}

export function Empty({ title, body }: { title: string; body: string }) {
  return <Tile><T v="tile">{title}</T><T muted>{body}</T></Tile>;
}

export { monthName };

type HistRow = { month: MonthKeyT; amount: number };

/** Bars for six months, then every amount written out in full underneath. */
export function History({ rows, cal }: { rows: HistRow[]; cal: 'persian' | 'gregorian' }) {
  const t = useTheme();
  const max = Math.max(...rows.map((r) => Math.abs(r.amount)), 1);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 110 }}>
        {rows.map((r, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6, justifyContent: 'flex-end', height: 110 }}>
            <View style={{ width: '100%', height: Math.max(4, (Math.abs(r.amount) / max) * 84), borderRadius: 6, backgroundColor: r.amount < 0 ? t.danger : i === rows.length - 1 ? t.accent : t.lineStrong }} />
            <T v="meta" muted>{monthName(cal, r.month).slice(0, 3)}</T>
          </View>
        ))}
      </View>
      <View>{[...rows].reverse().map((r, i) => <Row key={i} left={monthLabel(cal, r.month)} right={toman(r.amount)} />)}</View>
    </View>
  );
}

/** Goal (grey) next to what was saved (colour), per month. */
export function GoalChart({ rows, cal }: { rows: { month: MonthKeyT; saved: number; goal: number }[]; cal: 'persian' | 'gregorian' }) {
  const t = useTheme();
  const max = Math.max(...rows.flatMap((r) => [Math.abs(r.saved), r.goal]), 1);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 110 }}>
        {rows.map((r, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6, justifyContent: 'flex-end', height: 110 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 84 }}>
              <View style={{ width: 12, height: Math.max(3, (r.goal / max) * 84), borderRadius: 4, backgroundColor: t.lineStrong }} />
              <View style={{ width: 12, height: Math.max(3, (Math.abs(r.saved) / max) * 84), borderRadius: 4, backgroundColor: r.saved < 0 ? t.danger : t.accent }} />
            </View>
            <T v="meta" muted>{monthName(cal, r.month).slice(0, 3)}</T>
          </View>
        ))}
      </View>
      <T v="meta" muted>Grey is the goal. Colour is what you saved.</T>
    </View>
  );
}

/** Round profile icon at the top right. Opens a small menu. */
export function ProfileMenu() {
  const t = useTheme();
  const r = useRouter();
  const ins = useSafeAreaInsets();
  const { update, sync, mode } = useStore();
  const [open, setOpen] = React.useState(false);
  const go = (fn: () => void) => () => { setOpen(false); fn(); };
  const isDark = t.bg === '#08090a';
  const items: { label: string; onPress: () => void }[] = [
    { label: 'Settings', onPress: go(() => r.push('/settings')) },
    { label: 'Sync now', onPress: go(() => { sync(); }) },
    mode === 'owner' ? { label: 'Check data', onPress: go(() => r.push('/check-data')) } : { label: 'Bring in data', onPress: go(() => r.push('/bring-data')) },
    { label: isDark ? 'Switch to light' : 'Switch to dark', onPress: go(() => update({ theme: isDark ? 'light' : 'dark' })) },
  ];
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Profile and settings" onPress={() => setOpen(true)}
        style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.ink, marginTop: -6 }} />
        <View style={{ width: 24, height: 12, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: t.ink, marginTop: 3 }} />
      </Pressable>
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityLabel="Close menu" onPress={() => setOpen(false)} style={{ flex: 1 }}>
          <View style={{ position: 'absolute', top: ins.top + 100, right: 24, width: 220, backgroundColor: t.surfaceRaised, borderRadius: 20, paddingVertical: 8, borderWidth: 1, borderColor: t.line, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 12 }}>
            {items.map((it) => (
              <Pressable key={it.label} accessibilityRole="menuitem" onPress={it.onPress} style={{ minHeight: 48, paddingHorizontal: 20, justifyContent: 'center' }}>
                <T>{it.label}</T>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
