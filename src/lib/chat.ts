import { inMonth, sum } from './summary';
import { monthOf } from './dates';
import type { Calendar, Entry, MonthKey } from './types';

import { apiFetch } from './api';
import { parseAmount } from './numbers';
import { parseDate, todayIso } from './dates';

export interface ChatMsg { role: 'user' | 'assistant'; text: string }

/** Monthly totals only. No item names. */
export function chatContext(entries: Entry[], cal: Calendar, month: MonthKey, canEdit: boolean) {
  const savings = entries.filter((e) => e.type === 'savings');
  const spending = entries.filter((e) => e.type === 'spending');
  const months = new Map<string, { month: string; saved: number; goal: number; income: number }>();
  savings.forEach((e) => {
    const k = e.date.slice(0, 7);
    const m = months.get(k) ?? { month: k, saved: 0, goal: 0, income: 0 };
    m.saved += e.amount; m.goal += e.goal ?? 0; m.income += e.income ?? 0;
    months.set(k, m);
  });
  const rows = [...months.values()].sort((a, b) => (a.month < b.month ? -1 : 1)).map((m) => ({
    ...m,
    estimatedSpentFromIncome: m.income > 0 ? Math.max(0, m.income - m.saved) : null,
  }));
  const cur = inMonth(spending, cal, month);
  const byCat = new Map<string, number>();
  cur.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount));
  return {
    currency: 'Toman',
    today: todayIso(),
    canEdit,
    spendingByMonth: spendingByMonth(spending, cal),
    thisMonth: `${month.y}-${String(month.m).padStart(2, '0')}`,
    totalSaved: sum(savings),
    monthly: rows,
    spendingThisMonthByCategory: [...byCat].map(([name, amount]) => ({ name, amount })),
    spendingRowsInSheet: spending.length,
  };
}

function spendingByMonth(spending: Entry[], cal: Calendar) {
  const m = new Map<string, number>();
  spending.forEach((e) => {
    const k = monthOf(e.date, cal);
    const key = `${k.y}-${String(k.m).padStart(2, '0')}`;
    m.set(key, (m.get(key) ?? 0) + e.amount);
  });
  return [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([month, amount]) => ({ month, amount }));
}

export interface ProposedRow { type: 'savings' | 'spending'; date: string; item: string; category: string; amount: number }

/** Keeps only rows that are complete and sensible. The user still confirms them before they are saved. */
export function validateActions(x: unknown): ProposedRow[] {
  if (!Array.isArray(x)) return [];
  const out: ProposedRow[] = [];
  for (const a of x.slice(0, 10)) {
    if (!a || (a.type !== 'savings' && a.type !== 'spending')) continue;
    const date = parseDate(String(a.date));
    const amount = parseAmount(a.amount);
    if (!date || amount === null || amount === 0 || Math.abs(amount) > 1e13) continue;
    out.push({ type: a.type, date, item: String(a.item ?? '').slice(0, 120), category: String(a.category ?? '').slice(0, 60) || (a.type === 'savings' ? 'Savings' : 'Other'), amount });
  }
  return out;
}

export type ChatResult = { ok: true; text: string; actions: ProposedRow[] } | { ok: false; error: string };

export async function askCoach(messages: ChatMsg[], context: unknown): Promise<ChatResult> {
  try {
    const r = await apiFetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages, context }) });
    if (r.status === 401) return { ok: false, error: 'Your session ended. Log in again.' };
    const j = await r.json();
    if (j.reply) return { ok: true, text: String(j.reply), actions: validateActions(j.actions) };
    return { ok: false, error: j.error === 'not_configured' ? 'The AI key is not set up.' : 'The coach could not answer. Try again.' };
  } catch {
    return { ok: false, error: 'You seem to be offline.' };
  }
}
