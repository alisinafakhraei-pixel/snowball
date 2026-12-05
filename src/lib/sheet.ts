import { parseAmount, normalizeDigits } from './numbers';
import { parseDate, parseMonthName, todayIso, iso } from './dates';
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
  item: ['item', 'description', 'name', 'title', 'note', 'شرح', 'مورد'],
  category: ['category', 'group', 'holding', 'type', 'دسته', 'دسته بندی'],
  amount: ['amount', 'monthly savings', 'toman', 'price', 'value', 'cost', 'مبلغ', 'قیمت'],
};

const norm = (x: string) => normalizeDigits(x).replace(/\(.*?\)/g, '').trim().toLowerCase();

/** Guesses column positions from the header row. Earlier synonyms win, and a column is used once. */
export function detectColumns(header: string[]): Partial<ColumnMap> {
  const h = header.map(norm);
  const out: Partial<ColumnMap> = {};
  const used = new Set<number>();
  (Object.keys(SYN) as (keyof ColumnMap)[]).forEach((k) => {
    for (const syn of SYN[k]) {
      const i = h.findIndex((x, idx) => x === syn && !used.has(idx));
      if (i >= 0) { out[k] = i; used.add(i); return; }
    }
  });
  return out;
}

const findCol = (h: string[], names: string[]) => {
  for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; }
  return undefined;
};

/** Monthly tab: one row per month (month name, optionally with a year), amount can be negative. */
function parseMonthlyTab(rows: string[][], tab: string, today: string): TabResult {
  const h = (rows[0] ?? []).map(norm);
  const date = findCol(h, ['date', 'month']);
  const amount = findCol(h, ['monthly savings']);
  const goal = findCol(h, ['savings goal', 'goal']);
  const income = findCol(h, ['total income', 'income']);
  const note = findCol(h, ['major spending', 'notes', 'note']);
  const columns: Partial<ColumnMap> = {};
  if (date !== undefined) columns.date = date;
  if (amount !== undefined) columns.amount = amount;
  const entries: Entry[] = [];
  const unparsed: Unparsed[] = [];
  if (date === undefined || amount === undefined) {
    return { entries, unparsed, rowCount: 0, missingColumns: (['date', 'amount'] as (keyof ColumnMap)[]).filter((k) => columns[k] === undefined), columns };
  }
  const [ty, tm] = today.split('-').map(Number);
  const parsed: { row: number; m: number; y?: number; r: string[] }[] = [];
  let rowCount = 0;
  rows.slice(1).forEach((r, idx) => {
    if (r.every((x) => !x || !x.trim())) return;
    rowCount++;
    const row = idx + 2;
    const full = parseDate(r[date]);
    const mn = full ? null : parseMonthName(r[date]);
    if (full) { const [y, m] = full.split('-').map(Number); parsed.push({ row, m, y, r }); }
    else if (mn) parsed.push({ row, m: mn.m, y: mn.y, r });
    else unparsed.push({ tab, row, reason: 'Month not understood' });
  });
  // Years missing from month names are worked out backwards from the latest row.
  let curY = 0, curM = 0;
  for (let i = parsed.length - 1; i >= 0; i--) {
    const p = parsed[i];
    if (p.y === undefined) {
      p.y = i === parsed.length - 1 || curY === 0 ? (p.m > tm ? ty - 1 : ty) : curY - (p.m > curM ? 1 : 0);
    }
    curY = p.y; curM = p.m;
  }
  parsed.forEach((p) => {
    const a = parseAmount(p.r[amount]);
    if (a === null) return void unparsed.push({ tab, row: p.row, reason: 'Amount not a number' });
    const e: Entry = { type: 'savings', date: iso(p.y!, p.m, 1), item: 'Monthly savings', category: 'Savings', amount: a, row: p.row };
    const g = goal !== undefined ? parseAmount(p.r[goal]) : null;
    const inc = income !== undefined ? parseAmount(p.r[income]) : null;
    if (g !== null) e.goal = g;
    if (inc !== null) e.income = inc;
    const nt = note !== undefined ? (p.r[note] ?? '').trim() : '';
    if (nt) e.note = nt;
    entries.push(e);
  });
  return { entries, unparsed, rowCount, missingColumns: [], columns };
}

export interface TabResult {
  entries: Entry[];
  unparsed: Unparsed[];
  rowCount: number;
  missingColumns: (keyof ColumnMap)[];
  columns: Partial<ColumnMap>;
}

export function parseTab(rows: string[][], tab: string, type: EntryType, override?: Partial<ColumnMap>, today: string = todayIso()): TabResult {
  const header = rows[0] ?? [];
  if (type === 'savings' && header.map(norm).includes('monthly savings')) return parseMonthlyTab(rows, tab, today);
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
