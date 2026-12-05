import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { barWidth, changePct } from '../../lib/summary';
import { millions } from '../../lib/numbers';
import { monthName, addMonths } from '../../lib/dates';
import { useReview } from '../../lib/review';
import { useStore } from '../../lib/store';
import { useData, when } from '../../lib/useData';
import { Bar, CalendarToggle, Empty, LinkText, MonthSwitcher, Notice, Row, Screen, T, Tile } from '../../ui/kit';
import { useTheme } from '../../ui/theme';

export default function Home() {
  const r = useRouter();
  const t = useTheme();
  const { state, month, syncing } = useStore();
  const { s, empty, monthEmpty } = useData();
  const review = useReview(s);
  const cal = state.calendar;
  const prevName = monthName(cal, addMonths(month, -1));
  const sc = changePct(s.saved, s.prevSaved);
  const pc = changePct(s.spent, s.prevSpent);
  const top = s.categories.slice(0, 3);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T weight="semi" v="tile">Snowball</T>
        <LinkText label="Settings" onPress={() => r.push('/settings')} />
      </View>
      <CalendarToggle />
      <T v="meta" muted>{state.sample ? 'Sample data, not your sheet' : syncing ? 'Syncing from Google Sheet' : `Synced from Google Sheet, ${when(state.syncedAt)}`}</T>
      {state.lastError && !state.sample ? <Tile tone="sand" onPress={() => r.push('/sync-problem')}><T weight="medium" color={t.warning}>Last sync failed. Showing saved numbers.</T><T v="row" color={t.warning}>Tap to see what went wrong.</T></Tile> : null}
      <MonthSwitcher />
      {empty ? <Empty title="Your sheet is empty" body="Add rows to the Savings and Spending tabs, then sync again." /> : null}
      {!empty && monthEmpty ? <Empty title="Nothing this month" body="No savings or spending rows fall in this month." /> : null}
      {!empty && !monthEmpty ? (
        <>
          <Tile tone="green">
            <T muted>{s.saved < 0 ? `Taken out in ${monthName(cal, month)}` : `Saved in ${monthName(cal, month)}`}</T>
            <T v="key">{millions(Math.abs(s.saved))}</T>
            <T v="row" muted>Toman{sc !== null ? `, ${sc >= 0 ? 'up' : 'down'} ${Math.abs(sc)}% on ${prevName}` : ''}</T>
          </Tile>
          {s.goal > 0 ? (
            <Tile>
              <T muted>Savings goal</T>
              <T v="title">{millions(s.goal)}</T>
              <Bar ratio={barWidth(Math.max(s.saved, 0), s.goal)} color={s.saved >= s.goal ? t.success : t.ink} />
              <T v="row" muted>{Math.round((s.saved / s.goal) * 100)}% met{s.saved >= s.goal ? '. Goal reached.' : `. ${millions(s.goal - s.saved)} to go.`}</T>
            </Tile>
          ) : null}
          {s.income > 0 ? <Tile><T muted>Income</T><T v="title">{millions(s.income)}</T><T v="row" muted>Toman, from your sheet</T></Tile> : null}
          {s.spent > 0 ? (
            <Tile tone="sand">
              <T muted>Spent</T>
              <T v="title">{millions(s.spent)}</T>
              <T v="row" muted>Toman{pc !== null ? `, ${pc >= 0 ? 'up' : 'down'} ${Math.abs(pc)}%` : ''}</T>
            </Tile>
          ) : null}
          <Tile>
            <T muted>Total saved</T>
            <T v="title">{millions(s.totalSaved)}</T>
            <T v="row" muted>Toman put in over all time. Not today's market value.</T>
          </Tile>
          {top.length ? <Tile>
            <T v="tile">Where it went</T>
            {top.map((c) => (
              <View key={c.name} style={{ gap: 6 }}>
                <Row left={c.name} right={millions(c.amount)} onPress={() => r.push({ pathname: '/category', params: { name: c.name } })} />
                <Bar ratio={barWidth(c.amount, top[0].amount)} />
              </View>
            ))}
            <LinkText label="All spending" onPress={() => r.push('/spending')} />
          </Tile> : null}
          {s.savingsEntries[0]?.note ? <Tile tone="blue"><T v="row" muted>Major spending noted in your sheet</T><T>{s.savingsEntries[0].note}</T></Tile> : null}
          {state.switches.tips && review?.tips[0] ? (
            <Tile tone="sand"><T v="row" muted>Tip</T><T>{review.tips[0]}</T><LinkText label="See the full review" onPress={() => r.push('/coach')} /></Tile>
          ) : null}
          {state.switches.note && review ? <Tile tone="blue"><T v="row" muted>Your monthly note</T><T>{review.didWell}</T></Tile> : null}
        </>
      ) : null}
      {state.unparsed.length ? <Notice tone="warning" title={`${state.unparsed.length} rows could not be read`} body="They are not in these totals. Open Settings, then Check data, to see which." /> : null}
    </Screen>
  );
}
