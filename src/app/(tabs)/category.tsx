import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { capFor } from '../../lib/analyst';
import { millions } from '../../lib/numbers';
import { addMonths, monthLabel } from '../../lib/dates';
import { inMonth, history, sum } from '../../lib/summary';
import { useStore } from '../../lib/store';
import { CalendarToggle, Header, MonthSwitcher, Row, Screen, T, Tile } from '../../ui/kit';
import { History } from './savings';

export default function Category() {
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const { state, month } = useStore();
  const d = useMemo(() => {
    const all = state.entries.filter((e) => e.type === 'spending' && e.category === name);
    const items = inMonth(all, state.calendar, month).sort((a, b) => b.amount - a.amount);
    const avg = [1, 2, 3].reduce((a, n) => a + sum(inMonth(all, state.calendar, addMonths(month, -n))), 0) / 3;
    return { items, total: sum(items), hist: history(all, state.calendar, month), avg };
  }, [state.entries, state.calendar, month, name]);
  const cap = d.avg > 0 ? capFor(d.avg) : 0;
  return (
    <Screen>
      <Header title={name} back />
      <CalendarToggle />
      <MonthSwitcher />
      <Tile tone="sand"><T muted>Spent in {monthLabel(state.calendar, month)}</T><T v="key">{millions(d.total)}</T><T v="row" muted>Toman</T></Tile>
      <Tile><T v="tile">Last six months</T><History rows={d.hist} cal={state.calendar} /></Tile>
      <Tile><T v="tile">Items</T>{d.items.length === 0 ? <T muted>Nothing in this category this month.</T> : d.items.map((e) => <Row key={e.row} left={e.item || e.category} sub={e.date} right={millions(e.amount)} />)}</Tile>
      {state.switches.tips && cap > 0 && d.total > cap ? <Tile tone="sand"><T v="row" muted>Tip from Snowball review</T><T>Keep {name} under {millions(cap)} and you keep {millions(d.total - cap)} more.</T></Tile> : null}
    </Screen>
  );
}
