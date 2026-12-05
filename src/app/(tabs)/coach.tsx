import { useRouter } from 'expo-router';
import { monthLabel } from '../../lib/dates';
import { useReview } from '../../lib/review';
import { useStore } from '../../lib/store';
import { useData } from '../../lib/useData';
import { Button, CalendarToggle, Empty, Header, MonthSwitcher, Screen, T, Tile } from '../../ui/kit';

export default function Coach() {
  const r = useRouter();
  const { state, month } = useStore();
  const { s, empty, monthEmpty } = useData();
  const rev = useReview(s);
  const on = state.switches.review;
  return (
    <Screen>
      <Header title="Coach" />
      <CalendarToggle />
      <MonthSwitcher />
      {empty || monthEmpty ? <Empty title="Nothing to review" body="There are no rows in this month yet." /> : !on ? <Empty title="Review is off" body="Turn on the monthly review in Settings." /> : rev ? (
        <>
          <Tile tone="blue"><T v="row" muted>Review for {monthLabel(state.calendar, month)}</T><T v="tile">{rev.headline}</T></Tile>
          <Tile tone="green"><T v="tile">Went well</T>{rev.wentWell.length ? rev.wentWell.map((x) => <T key={x}>{x}</T>) : <T muted>Nothing stands out yet.</T>}</Tile>
          <Tile tone="sand"><T v="tile">Watch out</T>{rev.watchOut.length ? rev.watchOut.map((x) => <T key={x}>{x}</T>) : <T muted>Nothing to watch this month.</T>}</Tile>
          {state.switches.tips ? <Tile><T v="tile">Tips</T><T v="meta" muted>From {rev.source}</T>{rev.tips.length ? rev.tips.map((x) => <T key={x}>{x}</T>) : <T muted>No tips right now.</T>}</Tile> : null}
          <Tile><T v="tile">What you did well</T><T>{rev.didWell}</T></Tile>
          <Tile><T v="tile">What you added</T><T>{rev.added}</T></Tile>
          <T v="meta" muted>This is a summary of your own data, not financial advice.</T>
        </>
      ) : <Tile><T muted>Writing your review</T></Tile>}
      <Button kind="secondary" label="Compare a file with your sheet" onPress={() => r.push('/import')} />
    </Screen>
  );
}
