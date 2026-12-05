import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useStore } from '../lib/store';
import { Badge, Button, CalendarToggle, Field, Header, Notice, Row, Screen, T, Tile } from '../ui/kit';

export default function CheckData() {
  const r = useRouter();
  const { state, update, sync, syncing } = useStore();
  const [sv, setSv] = useState(state.mapping.savingsTab);
  const [sp, setSp] = useState(state.mapping.spendingTab);
  const count = (type: string) => state.entries.filter((e) => e.type === type).length;
  const bad = (tab: string) => state.unparsed.filter((u) => u.tab === tab);
  const [msg, setMsg] = useState<string | null>(null);
  const canRecheck = !!state.sheetId && sv.trim() !== '' && sp.trim() !== '';
  const recheck = async () => {
    setMsg(null);
    const mapping = { savingsTab: sv.trim(), spendingTab: sp.trim() };
    // sync reads the latest saved mapping, so save the names first
    update({ mapping });
    const ok = await sync();
    if (ok) setMsg('Checked. Everything above is up to date.');
    else r.push('/sync-problem');
  };
  return (
    <Screen>
      <Header title="Check your data" />
      <T muted>Here is what Snowball found. Nothing is changed in your sheet.</T>
      {state.lastError ? <Notice tone="warning" title="Last sync failed. These are the previously saved rows." /> : null}
      {[['Savings', state.mapping.savingsTab, 'savings'], ['Spending', state.mapping.spendingTab, 'spending']].map(([label, tab, type]) => (
        <Tile key={type}>
          <T v="tile">{label} tab</T>
          <Row left={`Tab: ${tab}`} />
          <Row left="Columns" right="Date, Item, Category, Amount" />
          <Row left="Rows read" right={String(count(type))} />
          <Row left="Rows not read" right={String(bad(tab).length)} />
          {bad(tab).length ? <Badge tone="warning" label="Needs a look" /> : <Badge tone="success" label="All rows read" />}
          {bad(tab).slice(0, 20).map((u) => <T key={u.row} v="row" muted>Row {u.row}: {u.reason}</T>)}
        </Tile>
      ))}
      <Tile>
        <T v="tile">Tab names</T>
        <Field label="Savings tab" value={sv} onChangeText={setSv} />
        <Field label="Spending tab" value={sp} onChangeText={setSp} />
        <Button kind="secondary" label="Check again" busy={syncing} disabled={!canRecheck} onPress={recheck} />
        {!state.sheetId ? <T v="meta" muted>Connect a sheet to check it again. You are looking at sample data.</T> : null}
        {msg ? <T v="row">{msg}</T> : null}
      </Tile>
      <Tile><T v="tile">Calendar</T><T v="row" muted>Dates are read in either calendar. This sets how months are shown.</T><CalendarToggle /></Tile>
      <Button label="Looks right, go to Home" onPress={() => r.replace('/home')} />
    </Screen>
  );
}
