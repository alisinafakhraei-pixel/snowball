import { supabase } from './supabase';
import type { Entry, EntryType } from './types';

interface Row { id: string; type: EntryType; date: string; item: string; category: string; amount: number | string; goal: number | string | null; income: number | string | null; note: string | null }

const num = (v: number | string | null | undefined) => (v === null || v === undefined ? undefined : Number(v));

export async function fetchEntries(): Promise<{ ok: true; entries: Entry[] } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'unavailable' };
  const all: Entry[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('entries').select('id,type,date,item,category,amount,goal,income,note').order('date', { ascending: true }).range(from, from + 999);
    if (error) return { ok: false, error: 'unavailable' };
    (data as Row[]).forEach((r, i) => all.push({ type: r.type, date: r.date, item: r.item, category: r.category, amount: Number(r.amount), goal: num(r.goal), income: num(r.income), note: r.note ?? undefined, row: from + i + 1 }));
    if (!data || data.length < 1000) break;
  }
  return { ok: true, entries: all };
}

type NewEntry = Pick<Entry, 'type' | 'date' | 'item' | 'category' | 'amount'> & { goal?: number; income?: number; note?: string };

export async function insertEntries(rows: NewEntry[], source: 'import' | 'chat'): Promise<string | null> {
  if (!supabase) return 'unavailable';
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map((e) => ({ type: e.type, date: e.date, item: e.item, category: e.category, amount: e.amount, goal: e.goal ?? null, income: e.income ?? null, note: e.note ?? null, source }));
    const { error } = await supabase.from('entries').insert(chunk);
    if (error) return error.message;
  }
  return null;
}

export async function clearEntries(): Promise<string | null> {
  if (!supabase) return 'unavailable';
  const { error } = await supabase.from('entries').delete().gte('date', '1900-01-01');
  return error ? error.message : null;
}

export async function recordImport(label: string, rowsSaved: number, unreadable: number, mapping: unknown): Promise<void> {
  if (!supabase) return;
  await supabase.from('imports').insert({ label: label.slice(0, 120), rows_saved: rowsSaved, unreadable, mapping });
}
