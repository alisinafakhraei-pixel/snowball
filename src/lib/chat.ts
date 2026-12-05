import { inMonth, sum } from './summary';
import { monthOf } from './dates';
import type { Calendar, Entry, MonthKey } from './types';

const BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';

export interface ChatMsg { role: 'user' | 'assistant'; text: string }

/** Monthly totals only. No item names. */
export function chatContext(entries: Entry[], cal: Calendar, month: MonthKey) {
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
    thisMonth: `${month.y}-${String(month.m).padStart(2, '0')}`,
    totalSaved: sum(savings),
    monthly: rows,
    spendingThisMonthByCategory: [...byCat].map(([name, amount]) => ({ name, amount })),
    spendingRowsInSheet: spending.length,
  };
}

export type ChatResult = { ok: true; text: string } | { ok: false; error: string };

export async function askCoach(messages: ChatMsg[], context: unknown): Promise<ChatResult> {
  try {
    const r = await fetch(`${BASE}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages, context }) });
    const j = await r.json();
    if (j.reply) return { ok: true, text: String(j.reply) };
    return { ok: false, error: j.error === 'not_configured' ? 'The AI key is not set up.' : 'The coach could not answer. Try again.' };
  } catch {
    return { ok: false, error: 'You seem to be offline.' };
  }
}
