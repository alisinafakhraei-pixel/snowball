import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import readXlsx from 'read-excel-file/browser';
import { RulesAnalyst } from '../../lib/analyst';
import { rowsFromTable } from '../../lib/compare';
import { importState } from '../../lib/importState';
import { parseCsv } from '../../lib/sheet';
import { useStore } from '../../lib/store';
import { Button, Header, Notice, Screen, T, Tile } from '../../ui/kit';

async function readTable(p: NonNullable<ReturnType<typeof importState.getPicked>>): Promise<string[][]> {
  const blob = p.file ?? (await (await fetch(p.uri)).blob());
  if (p.name.toLowerCase().endsWith('.xlsx')) {
    const sheets = await readXlsx(blob as Blob);
    const rows = (sheets[0]?.data ?? []) as unknown[][];
    return rows.map((r) => r.map((c: unknown) => (c instanceof Date ? c.toISOString().slice(0, 10) : c == null ? '' : String(c))));
  }
  return parseCsv(await blob.text());
}

export default function Analyzing() {
  const r = useRouter();
  const { state } = useStore();
  const [step, setStep] = useState('Reading the file');
  const [pct, setPct] = useState(0.1);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const p = importState.getPicked();
    if (!p) { r.replace('/import'); return; }
    (async () => {
      try {
        const table = await readTable(p);
        if (!live) return;
        setStep('Finding rows'); setPct(0.5);
        const parsed = rowsFromTable(table);
        if ('error' in parsed) { setErr(parsed.error); return; }
        setStep('Comparing with your sheet'); setPct(0.8);
        const findings = await RulesAnalyst.compareFile!(parsed.rows, state.entries);
        if (!live) return;
        importState.setResult({ fileName: p.name, fileRows: parsed.rows.length, skipped: parsed.skipped, matched: parsed.rows.length - findings.length, findings });
        importState.setPicked(null);
        r.replace('/result');
      } catch {
        if (live) setErr('Analysis failed. The file may be damaged or in an unexpected format.');
      }
    })();
    return () => { live = false; };
  }, []);

  return (
    <Screen>
      <Header title="Analyzing" />
      {err ? <><Notice tone="danger" title={err} /><Button label="Choose another file" onPress={() => r.replace('/import')} /></> : (
        <Tile><T>{step}</T><T v="meta" muted>{Math.round(pct * 100)}%</T><Button kind="secondary" label="Cancel" onPress={() => { importState.setPicked(null); r.replace('/import'); }} /></Tile>
      )}
    </Screen>
  );
}
