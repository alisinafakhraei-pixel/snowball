import { daysBetween } from './dates';
import { parseAmount } from './numbers';
import { parseDate } from './dates';
import { detectColumns } from './sheet';
import type { Entry, Finding, ImportRow } from './types';

/** A file row counts as tracked if a sheet row has the same amount within two days. Each sheet row matches once. */
export function matchRows(file: ImportRow[], entries: Entry[]): Finding[] {
  const used = new Set<number>();
  const findings: Finding[] = [];
  file.forEach((r) => {
    const i = entries.findIndex((e, idx) => !used.has(idx) && e.amount === r.amount && daysBetween(e.date, r.date) <= 2);
    if (i >= 0) used.add(i);
    else findings.push({ row: r, status: 'missing' });
  });
  return findings;
}

export interface FileRows {
  rows: ImportRow[];
  skipped: number;
}

/** Turns a table (CSV or Excel) into comparable rows using header guessing. */
export function rowsFromTable(table: string[][]): FileRows | { error: string } {
  const cols = detectColumns(table[0] ?? []);
  if (cols.date === undefined || cols.amount === undefined) return { error: 'Could not find a date and amount column.' };
  const rows: ImportRow[] = [];
  let skipped = 0;
  table.slice(1).forEach((r) => {
    if (r.every((x) => !x || !String(x).trim())) return;
    const date = parseDate(r[cols.date!]);
    const amount = parseAmount(r[cols.amount!]);
    if (!date || amount === null) return void skipped++;
    rows.push({ date, amount, item: cols.item !== undefined ? String(r[cols.item] ?? '') : '' });
  });
  return { rows, skipped };
}
