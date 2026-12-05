import { parseAmount, normalizeDigits } from './numbers';
import { parseDate } from './dates';
import type { ColumnMap, Entry, EntryType, Unparsed } from './types';

export type LinkResult = { ok: true; id: string } | { ok: false; reason: 'empty' | 'not_url' | 'wrong_host' | 'no_id' };

/** Only docs.google.com links are accepted. The id is all we ever send on. */
export function extractSheetId(input: string): LinkResult {
  const text = input.trim();
  if (!text) return { ok: false, reason: 'empty' };
  let u: URL;
  try {
    u = new URL(text);
  } catch {
    return { ok: false, reason: 'not_url' };
  }
  if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com') return { ok: false, reason: 'wrong_host' };
  const m = /^\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})(?:\/|$)/.exec(u.pathname);
  if (!m) return { ok: false, reason: 'no_id' };
  return { ok: true, id: m[1] };
}

/** Minimal RFC 4180 CSV parser. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"') {
        if (src[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const SYN: Record<keyof ColumnMap, string[]> = {
  date: ['date', 'day', 'تاریخ'],
  item: ['item', 'description', 'name', 'note', 'title', 'شرح', 'مورد'],
  category: ['category', 'type', 'group', 'holding', 'دسته', 'دسته بندی'],
  amount: ['amount', 'toman', 'price', 'value', 'cost', 'مبلغ', 'قیمت'],
};

/** Guesses column positions from the header row. Returns null for any it cannot find. */
export function detectColumns(header: string[]): Partial<ColumnMap> {
  const h = header.map((x) => normalizeDigits(x).trim().toLowerCase());
  const out: Partial<ColumnMap> = {};
  (Object.keys(SYN) as (keyof ColumnMap)[]).forEach((k) => {
    const i = h.findIndex((x) => SYN[k].includes(x));
    if (i >= 0) out[k] = i;
  });
  return out;
}

export interface TabResult {
  entries: Entry[];
  unparsed: Unparsed[];
  rowCount: number;
  missingColumns: (keyof ColumnMap)[];
  columns: Partial<ColumnMap>;
}

export function parseTab(rows: string[][], tab: string, type: EntryType, override?: Partial<ColumnMap>): TabResult {
  const header = rows[0] ?? [];
  const columns = { ...detectColumns(header), ...override };
  const missingColumns = (['date', 'item', 'category', 'amount'] as (keyof ColumnMap)[]).filter((k) => columns[k] === undefined);
  const entries: Entry[] = [];
  const unparsed: Unparsed[] = [];
  let rowCount = 0;
  if (missingColumns.length) return { entries, unparsed, rowCount, missingColumns, columns };
  const c = columns as ColumnMap;
  rows.slice(1).forEach((r, idx) => {
    if (r.every((x) => !x || !x.trim())) return;
    rowCount++;
    const row = idx + 2;
    const date = parseDate(r[c.date]);
    const amount = parseAmount(r[c.amount]);
    if (!date) return void unparsed.push({ tab, row, reason: 'Date not understood' });
    if (amount === null) return void unparsed.push({ tab, row, reason: 'Amount not a number' });
    entries.push({ type, date, item: (r[c.item] ?? '').trim(), category: (r[c.category] ?? '').trim() || 'Other', amount, row });
  });
  return { entries, unparsed, rowCount, missingColumns, columns };
}
