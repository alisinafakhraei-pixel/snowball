import { addMonths, monthIndex, monthOf, monthIndex as idx } from './dates';
import type { Calendar, CategoryTotal, Entry, MonthKey, MonthSummary } from './types';

export const sum = (xs: Entry[]) => xs.reduce((a, e) => a + e.amount, 0);

export function inMonth(entries: Entry[], cal: Calendar, k: MonthKey): Entry[] {
  const target = monthIndex(k);
  return entries.filter((e) => monthIndex(monthOf(e.date, cal)) === target);
}

export function byCategory(entries: Entry[]): CategoryTotal[] {
  const map = new Map<string, number>();
  entries.forEach((e) => map.set(e.category, (map.get(e.category) ?? 0) + e.amount));
  return [...map].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
}

/** Percentage change against the previous month, or null when the previous month is zero. */
export function changePct(now: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((now - prev) / prev) * 100);
}

export function barWidth(amount: number, reference: number): number {
  if (reference <= 0) return 0;
  return Math.max(0, Math.min(1, amount / reference));
}

export function monthsWithData(entries: Entry[], cal: Calendar): MonthKey[] {
  const seen = new Map<number, MonthKey>();
  entries.forEach((e) => {
    const k = monthOf(e.date, cal);
    seen.set(monthIndex(k), k);
  });
  return [...seen.values()].sort((a, b) => monthIndex(a) - monthIndex(b));
}

export function history(entries: Entry[], cal: Calendar, end: MonthKey, count = 6) {
  return Array.from({ length: count }, (_, i) => addMonths(end, i - (count - 1))).map((month) => ({
    month,
    amount: sum(inMonth(entries, cal, month)),
  }));
}

/** Income minus what was saved. Zero when the sheet has no income for the month. */
export function estSpent(savingsRows: Entry[]): number {
  const income = savingsRows.reduce((a, e) => a + (e.income ?? 0), 0);
  if (income <= 0) return 0;
  return Math.max(0, income - sum(savingsRows));
}

export function summarize(all: Entry[], cal: Calendar, month: MonthKey): MonthSummary {
  const savings = all.filter((e) => e.type === 'savings');
  const spending = all.filter((e) => e.type === 'spending');
  const prev = addMonths(month, -1);
  const curSp = inMonth(spending, cal, month);
  const curSv = inMonth(savings, cal, month);
  const prev3Avg: Record<string, number> = {};
  const prev3 = [1, 2, 3].map((n) => byCategory(inMonth(spending, cal, addMonths(month, -n))));
  const names = new Set(prev3.flat().map((c) => c.name));
  names.forEach((n) => {
    prev3Avg[n] = prev3.reduce((a, list) => a + (list.find((c) => c.name === n)?.amount ?? 0), 0) / 3;
  });
  const earlier = monthsWithData(all, cal).filter((k) => idx(k) < idx(month)).length;
  const prevNames = new Set(byCategory(inMonth(spending, cal, prev)).map((c) => c.name));
  const newOnes = curSp.filter((e) => !prevNames.has(e.category));
  void newOnes;
  const biggest = curSp.length ? [...curSp].sort((a, b) => b.amount - a.amount)[0] : null;
  return {
    cal, month,
    saved: sum(curSv), spent: sum(curSp),
    prevSaved: sum(inMonth(savings, cal, prev)), prevSpent: sum(inMonth(spending, cal, prev)),
    totalSaved: sum(savings),
    goal: curSv.reduce((a, e) => a + (e.goal ?? 0), 0),
    income: curSv.reduce((a, e) => a + (e.income ?? 0), 0),
    estimatedSpent: estSpent(curSv),
    prevEstimatedSpent: estSpent(inMonth(savings, cal, prev)),
    categories: byCategory(curSp),
    prevCategories: byCategory(inMonth(spending, cal, prev)),
    prev3Avg,
    purchases: [...curSp].sort((a, b) => (a.date < b.date ? 1 : -1)),
    savingsEntries: [...curSv].sort((a, b) => (a.date < b.date ? 1 : -1)),
    savingsHistory: history(savings, cal, month),
    earlierMonths: earlier,
    biggestNewPurchase: biggest,
  };
}

/** Allocation by holding, all time or one month. Shares add to 100. */
export function allocation(savings: Entry[], cal: Calendar, month: MonthKey, scope: 'all' | 'month') {
  const list = scope === 'all' ? savings : inMonth(savings, cal, month);
  return byCategory(list);
}
