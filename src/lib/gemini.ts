import { RulesAnalyst, type Analyst } from './analyst';
import type { MonthSummary, Review } from './types';

const BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';
const strs = (x: unknown): x is string[] => Array.isArray(x) && x.length <= 8 && x.every((s) => typeof s === 'string' && s.length < 300 && !/—/.test(s));
const str = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 300 && !/—/.test(x);

export function validateReview(x: any): Omit<Review, 'source'> | null {
  if (!x || !str(x.headline) || !strs(x.wentWell) || !strs(x.watchOut) || !strs(x.tips) || !str(x.didWell) || !str(x.added)) return null;
  return { headline: x.headline, wentWell: x.wentWell, watchOut: x.watchOut, tips: x.tips, didWell: x.didWell, added: x.added };
}

/** Aggregates only. No item names, no raw rows. */
export function aggregate(s: MonthSummary) {
  return {
    month: `${s.month.y}-${String(s.month.m).padStart(2, '0')}`,
    saved: s.saved, goal: s.goal, income: s.income,
    savingsRatePercent: s.income > 0 ? Math.round((s.saved / s.income) * 100) : null,
    spentFromSpendingTab: s.spent, estimatedSpentFromIncome: s.estimatedSpent,
    previousSaved: s.prevSaved, previousSpent: s.prevSpent, previousEstimatedSpent: s.prevEstimatedSpent,
    categories: s.categories.map((c) => ({ name: c.name, amount: c.amount })),
    previousCategories: s.prevCategories,
    savedLastSixMonths: s.savingsHistory.map((h) => h.amount),
    totalSaved: s.totalSaved,
    earlierMonthsWithData: s.earlierMonths,
  };
}

export const GeminiAnalyst: Analyst = {
  async monthlyReview(s): Promise<Review> {
    try {
      const r = await fetch(`${BASE}/api/review`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(aggregate(s)) });
      const j = await r.json();
      const v = validateReview(j.review);
      if (v) return { ...v, source: 'Gemini, a summary of your data and not financial advice' };
    } catch {}
    return RulesAnalyst.monthlyReview(s);
  },
};
