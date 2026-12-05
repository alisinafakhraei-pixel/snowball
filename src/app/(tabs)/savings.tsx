import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { allocation, barWidth, changePct } from '../../lib/summary';
import { millions, shares } from '../../lib/numbers';
import { monthName, monthLabel } from '../../lib/dates';
import { useStore } from '../../lib/store';
import { useData } from '../../lib/useData';
import { Bar, CalendarToggle, Empty, Header, LinkText, MonthSwitcher, Row, Screen, T, Tile } from '../../ui/kit';
import { useTheme } from '../../ui/theme';

export function History({ rows, cal, tone }: { rows: { month: { y: number; m: number }; amount: number }[]; cal: 'persian' | 'gregorian'; tone?: string }) {
  const t = useTheme();
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 120 }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4, justifyContent: 'flex-end', height: 120 }}>
          <T v="meta" muted>{millions(r.amount)}</T>
          <View style={{ width: '100%', height: Math.max(4, (r.amount / max) * 64), borderRadius: 6, backgroundColor: i === rows.length - 1 ? (tone ?? t.ink) : t.lineStrong }} />
          <T v="meta" muted>{monthName(cal, r.month).slice(0, 3)}</T>
        </View>
      ))}
    </View>
  );
}

export default function Savings() {
  const r = useRouter();
  const { state, month } = useStore();
  const { s, empty } = useData();
  const alloc = allocation(state.entries.filter((e) => e.type === 'savings'), state.calendar, month, 'month');
  const sh = shares(alloc.map((a) => a.amount));
  const ch = changePct(s.saved, s.prevSaved);
  return (
    <Screen>
      <Header title="Savings" />
      <CalendarToggle />
      <MonthSwitcher />
      {empty ? <Empty title="No savings yet" body="Rows in your Savings tab show up here after a sync." /> : (
        <>
          <Tile tone="green"><T muted>Saved in {monthLabel(state.calendar, month)}</T><T v="key">{millions(s.saved)}</T><T v="row" muted>Toman{ch !== null ? `, ${ch >= 0 ? 'up' : 'down'} ${Math.abs(ch)}% on last month` : ''}</T></Tile>
          {s.goal > 0 ? <Tile><T v="tile">Goal</T><T>{millions(s.goal)} goal, {Math.round((s.saved / s.goal) * 100)}% met.</T><Bar ratio={barWidth(Math.max(s.saved, 0), s.goal)} /></Tile> : null}
          {alloc.length > 1 ? <Tile>
            <T v="tile">Where it went</T>
            {alloc.length === 0 ? <T muted>No savings this month.</T> : alloc.map((a, i) => (
              <View key={a.name} style={{ gap: 6 }}><Row left={a.name} right={`${sh[i]}%`} sub={`${millions(a.amount)} Toman`} /><Bar ratio={barWidth(a.amount, alloc[0].amount)} /></View>
            ))}
            <LinkText label="All investments" onPress={() => r.push('/investments')} />
          </Tile> : null}
          <Tile><T v="tile">Last six months</T><History rows={s.savingsHistory} cal={state.calendar} /></Tile>
          <Tile>
            <T v="tile">This month</T>
            {s.savingsEntries.length === 0 ? <T muted>Nothing saved this month.</T> : s.savingsEntries.map((e) => <Row key={e.row} left={e.item || e.category} sub={`${e.category}, ${e.date}`} right={millions(e.amount)} />)}
          </Tile>
        </>
      )}
    </Screen>
  );
}
