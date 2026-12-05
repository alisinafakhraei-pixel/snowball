import { View } from 'react-native';
import { useState } from 'react';
import { allocation, barWidth } from '../../lib/summary';
import { millions, shares } from '../../lib/numbers';
import { useStore } from '../../lib/store';
import { Bar, Empty, Header, Row, Screen, Segmented, T, Tile } from '../../ui/kit';

export default function Investments() {
  const { state, month } = useStore();
  const [scope, setScope] = useState<'all' | 'month'>('all');
  const savings = state.entries.filter((e) => e.type === 'savings');
  const alloc = allocation(savings, state.calendar, month, scope);
  const total = alloc.reduce((a, b) => a + b.amount, 0);
  const sh = shares(alloc.map((a) => a.amount));
  const moves = [...savings].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  const top = alloc[0];
  return (
    <Screen>
      <Header title="Investments" back />
      {savings.length === 0 ? <Empty title="No investments yet" body="Rows in your Savings tab show up here after a sync." /> : (
        <>
          <Tile tone="green"><T muted>Total put in</T><T v="key">{millions(total)}</T><T v="row" muted>Toman, money put in. Not today's market value.</T></Tile>
          <Segmented value={scope} onChange={setScope} options={[{ key: 'all', label: 'All time' }, { key: 'month', label: 'This month' }]} />
          <Tile>
            <T v="tile">Allocation</T>
            {alloc.length === 0 ? <T muted>Nothing in this period.</T> : alloc.map((a, i) => (
              <View key={a.name} style={{ gap: 6 }}><Row left={a.name} right={`${sh[i]}%`} sub={`${millions(a.amount)} Toman`} /><Bar ratio={barWidth(a.amount, total)} /></View>
            ))}
          </Tile>
          <Tile><T v="tile">Latest moves</T>{moves.map((e) => <Row key={e.row} left={e.item || e.category} sub={`${e.category}, ${e.date}`} right={millions(e.amount)} />)}</Tile>
          {top ? <Tile tone="blue"><T v="row" muted>Observation</T><T>{top.name} is {sh[0]}% of what you put in.</T></Tile> : null}
        </>
      )}
    </Screen>
  );
}
