import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { barWidth, changePct, inMonth, sum } from '../../lib/summary';
import { toman } from '../../lib/numbers';
import { monthName, addMonths } from '../../lib/dates';
import { useReview } from '../../lib/review';
import { useStore } from '../../lib/store';
import { useData } from '../../lib/useData';
import { Bar, Empty, GoalChart, History, LinkText, Notice, ProfileMenu, Row, Screen, T, Tile } from '../../ui/kit';
import { useTheme } from '../../ui/theme';

export default function Home() {
  const r = useRouter();
  const t = useTheme();
  const { state } = useStore();
  const { s, month, empty, monthEmpty } = useData({ current: true });
  const review = useReview(s);
  const cal = state.calendar;
  const prevName = monthName(cal, addMonths(month, -1));
  const sc = changePct(s.saved, s.prevSaved);
  const pc = changePct(s.spent, s.prevSpent);
  const top = s.categories.slice(0, 3);
  const savings = state.entries.filter((e) => e.type === 'savings');
  const goalRows = s.savingsHistory.map((h) => {
    const list = inMonth(savings, cal, h.month);
    return { month: h.month, saved: h.amount, goal: list.reduce((a, e) => a + (e.goal ?? 0), 0) };
  });
  const hasGoals = goalRows.some((g) => g.goal > 0);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T weight="semi" v="tile">Snowball</T>
        <ProfileMenu />
      </View>
      {state.lastError ? <Tile tone="sand" onPress={() => r.push('/sync-problem')}><T weight="medium" color={t.warning}>Last sync failed. Showing saved numbers.</T><T v="row" color={t.warning}>Tap to see what went wrong.</T></Tile> : null}
      {empty ? <Empty title="Your sheet is empty" body="Add rows to the Savings and Spending tabs. The app updates by itself." /> : null}
      {!empty && monthEmpty ? <Empty title="Nothing this month yet" body="No savings or spending rows fall in this month." /> : null}
      {!empty ? (
        <>
          {!monthEmpty ? (
            <>
              <Tile tone="green">
                <T muted>{s.saved < 0 ? `Taken out in ${monthName(cal, month)}` : `Saved in ${monthName(cal, month)}`}</T>
                <T v="key" style={{ fontSize: 40 }}>{toman(Math.abs(s.saved))}</T>
                <T v="row" muted>Toman{sc !== null ? `, ${sc >= 0 ? 'up' : 'down'} ${Math.abs(sc)}% on ${prevName}` : ''}</T>
              </Tile>
              {s.goal > 0 ? (
                <Tile>
                  <T muted>Savings goal</T>
                  <T v="title">{toman(s.goal)}</T>
                  <Bar ratio={barWidth(Math.max(s.saved, 0), s.goal)} color={s.saved >= s.goal ? t.success : undefined} />
                  <T v="row" muted>{Math.round((s.saved / s.goal) * 100)}% met{s.saved >= s.goal ? '. Goal reached.' : `. ${toman(s.goal - s.saved)} to go.`}</T>
                </Tile>
              ) : null}
              {s.income > 0 ? <Tile><T muted>Income</T><T v="title">{toman(s.income)}</T><T v="row" muted>Toman, from your sheet</T></Tile> : null}
              {s.spent === 0 && s.estimatedSpent > 0 ? (
                <Tile tone="sand">
                  <T muted>Estimated spending</T>
                  <T v="title">{toman(s.estimatedSpent)}</T>
                  <T v="row" muted>Toman. Income minus what you saved{changePct(s.estimatedSpent, s.prevEstimatedSpent) !== null ? `, ${s.estimatedSpent >= s.prevEstimatedSpent ? 'up' : 'down'} ${Math.abs(changePct(s.estimatedSpent, s.prevEstimatedSpent) ?? 0)}% on ${prevName}` : ''}. Add rows to the Spending tab for exact numbers.</T>
                </Tile>
              ) : null}
              {s.spent > 0 ? (
                <Tile tone="sand">
                  <T muted>Spent</T>
                  <T v="title">{toman(s.spent)}</T>
                  <T v="row" muted>Toman{pc !== null ? `, ${pc >= 0 ? 'up' : 'down'} ${Math.abs(pc)}%` : ''}</T>
                </Tile>
              ) : null}
            </>
          ) : null}
          <Tile>
            <T muted>Total saved</T>
            <T v="title">{toman(s.totalSaved)}</T>
            <T v="row" muted>Toman put in over all time. Not today's market value.</T>
          </Tile>
          <Tile><T v="tile">Saved each month</T><History rows={s.savingsHistory} cal={cal} /></Tile>
          {hasGoals ? <Tile><T v="tile">Saved against goal</T><GoalChart rows={goalRows} cal={cal} /></Tile> : null}
          {top.length ? (
            <Tile>
              <T v="tile">Where it went</T>
              {top.map((c) => (
                <View key={c.name} style={{ gap: 6 }}>
                  <Row left={c.name} right={toman(c.amount)} onPress={() => r.push({ pathname: '/category', params: { name: c.name } })} />
                  <Bar ratio={barWidth(c.amount, top[0].amount)} />
                </View>
              ))}
              <LinkText label="All spending" onPress={() => r.push('/spending')} />
            </Tile>
          ) : null}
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
void sum;
