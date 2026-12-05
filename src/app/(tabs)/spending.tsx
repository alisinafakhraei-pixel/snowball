import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { barWidth, changePct } from '../../lib/summary';
import { toman } from '../../lib/numbers';
import { monthLabel, addMonths, monthName } from '../../lib/dates';
import { useStore } from '../../lib/store';
import { useData } from '../../lib/useData';
import { Bar, CalendarToggle, Empty, Header, MonthSwitcher, Row, Screen, T, Tile } from '../../ui/kit';

export default function Spending() {
  const r = useRouter();
  const { state, month } = useStore();
  const { s, empty } = useData();
  const ch = changePct(s.spent, s.prevSpent);
  return (
    <Screen>
      <Header title="Spending" />
      <CalendarToggle />
      <MonthSwitcher />
      {s.spent === 0 && s.estimatedSpent > 0 ? <Tile tone="sand"><T muted>Estimated spending in {monthLabel(state.calendar, month)}</T><T v="title">{toman(s.estimatedSpent)}</T><T v="row" muted>Toman. Income minus what you saved. Add rows to the Spending tab for exact numbers by category.</T></Tile> : null}
      {empty ? <Empty title="No spending yet" body="Rows in your Spending tab show up here after a sync." /> : s.spent === 0 && s.estimatedSpent > 0 ? null : (
        <>
          <Tile tone="sand"><T muted>Spent in {monthLabel(state.calendar, month)}</T><T v="key">{toman(s.spent)}</T><T v="row" muted>Toman{ch !== null ? `, ${ch >= 0 ? 'up' : 'down'} ${Math.abs(ch)}% on ${monthName(state.calendar, addMonths(month, -1))}` : ''}</T></Tile>
          <Tile>
            <T v="tile">Categories</T>
            {s.categories.length === 0 ? <T muted>No spending this month.</T> : s.categories.map((c) => (
              <View key={c.name} style={{ gap: 6 }}><Row left={c.name} right={toman(c.amount)} onPress={() => r.push({ pathname: '/category', params: { name: c.name } })} /><Bar ratio={barWidth(c.amount, s.spent)} /></View>
            ))}
          </Tile>
          <Tile><T v="tile">Latest purchases</T>{s.purchases.length === 0 ? <T muted>None this month.</T> : s.purchases.slice(0, 5).map((e) => <Row key={e.row} left={e.item || e.category} sub={`${e.category}, ${e.date}`} right={toman(e.amount)} />)}</Tile>
        </>
      )}
    </Screen>
  );
}
