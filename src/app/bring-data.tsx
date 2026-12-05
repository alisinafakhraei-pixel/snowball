import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import readXlsx from 'read-excel-file/browser';
import { apiFetch } from '../lib/api';
import { clearEntries, insertEntries, recordImport } from '../lib/db';
import { toman } from '../lib/numbers';
import { extractSheetId, parseCsv, parseMapped, validateMapping, type TabMapping, type TabResult } from '../lib/sheet';
import { useStore } from '../lib/store';
import { Badge, Button, Field, Header, LinkText, Notice, Row, Screen, T, Tile } from '../ui/kit';

interface RawTab { name: string; rows: string[][] }
interface Mapped { raw: RawTab; map: TabMapping; result: TabResult; skip: boolean }

const MAX_BYTES = 5 * 1024 * 1024;
const LINK_ERR: Record<string, string> = { empty: 'Paste your sheet link first.', not_url: 'That does not look like a link.', wrong_host: 'Only links that start with docs.google.com work.', no_id: 'That is not a Google Sheets link.' };

const cell = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? '' : String(v));

export default function BringData() {
  const r = useRouter();
  const { mode, state, reloadData } = useStore();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [mapped, setMapped] = useState<Mapped[] | null>(null);

  async function analyse(tabs: RawTab[], from: string) {
    setBusy('Understanding your layout');
    const sample = tabs.map((t) => ({ name: t.name, rows: t.rows.slice(0, 12).map((row) => row.map((c) => cell(c).slice(0, 60))) }));
    try {
      const res = await apiFetch('/api/map', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tabs: sample }) });
      const j = await res.json();
      if (!j.tabs) throw new Error(j.error ?? 'failed');
      const out: Mapped[] = tabs.map((t) => {
        const width = Math.max(0, ...t.rows.slice(0, 50).map((x) => x.length));
        const found = (j.tabs as any[]).find((m) => m.name === t.name) ?? {};
        const map = validateMapping({ ...found, name: t.name }, width) ?? { name: t.name, kind: 'skip', layout: 'transactions', date: -1, amount: -1, item: -1, category: -1, goal: -1, income: -1, note: -1 } as TabMapping;
        return { raw: t, map, result: parseMapped(t.rows, map), skip: map.kind === 'skip' };
      });
      setLabel(from);
      setMapped(out);
    } catch {
      setErr('Could not work out the layout. Check the file has a header row, then try again.');
    }
    setBusy(null);
  }

  async function fromLink() {
    setErr(null);
    const res = extractSheetId(url);
    if (!res.ok) return setErr(LINK_ERR[res.reason]);
    setBusy('Reading your sheet');
    const gid = /[#?&]gid=(\d{1,12})/.exec(url)?.[1];
    try {
      const q = gid ? `id=${res.id}&gid=${gid}` : `id=${res.id}&first=1`;
      const resp = await apiFetch(`/api/sheet?${q}`);
      const j = await resp.json();
      if (j.error === 'not_public') throw new Error('The sheet is not public. Set General access to Anyone with the link, then try again.');
      if (j.csv === undefined) throw new Error('Could not read that sheet. Check the link.');
      await analyse([{ name: gid ? `Tab ${gid}` : 'Sheet', rows: parseCsv(j.csv) }], 'Google Sheet');
    } catch (e: any) {
      setErr(e?.message ?? 'Could not read that sheet.');
      setBusy(null);
    }
  }

  async function fromFile() {
    setErr(null);
    const pick = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (pick.canceled) return;
    const a = pick.assets[0];
    const lower = a.name.toLowerCase();
    if (!/\.(csv|xlsx)$/.test(lower)) return setErr('Unsupported file. Choose a CSV or Excel (.xlsx) file.');
    if ((a.size ?? 0) > MAX_BYTES) return setErr('That file is too large. The limit is 5 MB.');
    setBusy('Reading your file');
    try {
      const blob: Blob = (a as any).file ?? (await (await fetch(a.uri)).blob());
      let tabs: RawTab[];
      if (lower.endsWith('.xlsx')) {
        const sheets = await readXlsx(blob);
        tabs = sheets.map((s: any) => ({ name: String(s.sheet), rows: (s.data as unknown[][]).map((row) => row.map(cell)) })).filter((t) => t.rows.length > 1);
      } else tabs = [{ name: a.name.replace(/\.csv$/i, ''), rows: parseCsv(await blob.text()) }];
      if (!tabs.length) throw new Error('The file has no rows.');
      await analyse(tabs, a.name);
    } catch (e: any) {
      setErr(e?.message ?? 'Could not read that file.');
      setBusy(null);
    }
  }

  async function save(replace: boolean) {
    if (!mapped) return;
    const use = mapped.filter((m) => !m.skip && m.map.kind !== 'skip');
    const rows = use.flatMap((m) => m.result.entries);
    if (!rows.length) return setErr('There are no rows to save. Turn a tab on, or try another file.');
    setBusy('Saving your copy');
    setErr(null);
    if (replace) {
      const e = await clearEntries();
      if (e) { setBusy(null); return setErr('Could not clear your old data. Nothing was changed.'); }
    }
    const e = await insertEntries(rows, 'import');
    if (e) { setBusy(null); return setErr('Could not save. Try again.'); }
    await recordImport(label, rows.length, use.reduce((a, m) => a + m.result.unparsed.length, 0), use.map((m) => m.map));
    await reloadData();
    setBusy(null);
    r.replace('/home');
  }

  const header = (m: Mapped, i: number) => (i >= 0 ? m.raw.rows[0]?.[i] ?? '' : 'none');

  return (
    <Screen>
      <Header title="Bring your data" back={state.entries.length > 0} />
      {!mapped ? (
        <>
          <T muted>Give Snowball your sheet or file once. The AI works out which column is which, and Snowball keeps a copy only you can see. Your original is never changed.</T>
          {err ? <Notice tone="danger" title={err} /> : null}
          <Tile>
            <T v="tile">Google Sheet link</T>
            <T v="row" muted>Set General access to Anyone with the link, role Viewer. Anyone with the link can see it, so do not share it. To read another tab, paste the link while that tab is open.</T>
            <Field label="Sheet link" value={url} onChangeText={setUrl} placeholder="https://docs.google.com/spreadsheets/d/..." keyboardType="url" />
            <Button label="Read my sheet" onPress={fromLink} busy={!!busy} />
          </Tile>
          <Tile>
            <T v="tile">A file</T>
            <T v="row" muted>CSV or Excel, up to 5 MB. Excel files can have several tabs.</T>
            <Button kind="secondary" label="Choose a file" onPress={fromFile} busy={!!busy} />
          </Tile>
          {busy ? <T muted>{busy}</T> : null}
          <T v="meta" muted>Only the first rows go to the AI to find the columns. Dates and amounts are read by Snowball itself.</T>
        </>
      ) : (
        <>
          <T muted>This is what Snowball understood. Check it, then save your copy.</T>
          {err ? <Notice tone="danger" title={err} /> : null}
          {mapped.map((m, i) => (
            <Tile key={m.raw.name + i}>
              <T v="tile">{m.raw.name}</T>
              <Badge tone={m.skip ? 'warning' : 'success'} label={m.skip ? 'Skipped' : m.map.kind === 'savings' ? 'Savings' : 'Spending'} />
              {m.map.why ? <T v="row" muted>{m.map.why}</T> : null}
              {m.map.kind !== 'skip' ? (
                <>
                  <Row left="Layout" right={m.map.layout === 'monthly' ? 'One row per month' : 'One row per entry'} />
                  <Row left="Date" right={header(m, m.map.date)} />
                  <Row left="Amount" right={header(m, m.map.amount)} />
                  <Row left="Item" right={header(m, m.map.item)} />
                  <Row left="Category" right={header(m, m.map.category)} />
                  <Row left="Rows read" right={String(m.result.entries.length)} />
                  <Row left="Rows not read" right={String(m.result.unparsed.length)} />
                  {m.result.entries.slice(0, 3).map((e, k) => <Row key={k} left={e.item || e.category} sub={e.date} right={toman(e.amount)} />)}
                  {m.result.unparsed.slice(0, 5).map((u) => <T key={u.row} v="row" muted>Row {u.row}: {u.reason}</T>)}
                  <LinkText label={m.skip ? 'Include this tab' : 'Skip this tab'} onPress={() => setMapped(mapped.map((x, j) => (j === i ? { ...x, skip: !x.skip } : x)))} />
                </>
              ) : null}
            </Tile>
          ))}
          <Button label={state.entries.length ? 'Replace my data with this' : 'Save my copy'} onPress={() => save(true)} busy={!!busy} />
          {state.entries.length ? <Button kind="secondary" label="Add to my data" onPress={() => save(false)} busy={!!busy} /> : null}
          <Button kind="secondary" label="Start again" onPress={() => { setMapped(null); setErr(null); }} />
        </>
      )}
      {mode !== 'user' ? <Notice tone="warning" title="Log in first to save a copy." /> : null}
    </Screen>
  );
}
