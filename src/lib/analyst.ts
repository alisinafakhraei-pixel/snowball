import { millions } from './numbers';
import type { Entry, ImportRow, Finding, MonthSummary, Review } from './types';
import { matchRows } from './compare';

export interface Analyst {
  monthlyReview(summary: MonthSummary): Promise<Review>;
  compareFile?(file: ImportRow[], entries: Entry[]): Promise<Finding[]>;
}

const M = 1_000_000;
export const capFor = (avg: number) => Math.ceil((avg * 1.1) / M) * M;

export function rulesReview(s: MonthSummary): Review {
  const wentWell: string[] = [];
  const watchOut: string[] = [];
  const tips: string[] = [];
  const hasHistory = s.earlierMonths >= 1;

  const best = Math.max(...s.savingsHistory.map((h) => h.amount));
  if (s.saved > 0 && s.saved === best && s.savingsHistory.filter((h) => h.amount > 0).length > 1) {
    wentWell.push('Your best savings month of the last six.');
  }
  if (s.goal > 0 && s.saved >= s.goal) wentWell.push(`You met your savings goal of ${millions(s.goal)}.`);
  if (s.goal > 0 && s.saved < s.goal) watchOut.push(s.saved < 0 ? `You took out ${millions(-s.saved)} and the goal was ${millions(s.goal)}.` : `You saved ${millions(s.saved)} against a goal of ${millions(s.goal)}.`);
  if (s.savingsEntries.length >= 3) wentWell.push(`You saved ${s.savingsEntries.length} times this month.`);

  if (hasHistory) {
    s.categories.forEach((c) => {
      const prev = s.prevCategories.find((p) => p.name === c.name)?.amount ?? 0;
      if (prev > 0 && (c.amount - prev) / prev > 0.25) {
        watchOut.push(`${c.name} is up ${Math.round(((c.amount - prev) / prev) * 100)}% on last month.`);
      }
      const avg = s.prev3Avg[c.name];
      if (avg > 0) {
        const cap = capFor(avg);
        if (c.amount > cap) tips.push(`Keep ${c.name} under ${millions(cap)} and you keep ${millions(c.amount - cap)} more.`);
      }
    });
  }
  s.categories.forEach((c) => {
    const big = s.purchases.filter((p) => p.category === c.name).sort((a, b) => b.amount - a.amount)[0];
    if (big && c.amount > 0 && s.purchases.filter((p) => p.category === c.name).length > 1 && big.amount > c.amount / 2) {
      watchOut.push(`One purchase, ${big.item || 'unnamed'}, is over half of ${c.name}.`);
    }
  });

  const top = s.categories[0];
  let added = 'Nothing new to add yet.';
  if (hasHistory && top) {
    const incs = s.categories.map((c) => ({ c, d: c.amount - (s.prevCategories.find((p) => p.name === c.name)?.amount ?? 0) })).sort((a, b) => b.d - a.d);
    const parts: string[] = [];
    if (s.biggestNewPurchase) parts.push(`Biggest purchase: ${s.biggestNewPurchase.item || s.biggestNewPurchase.category}, ${millions(s.biggestNewPurchase.amount)}.`);
    if (incs[0] && incs[0].d > 0) parts.push(`Biggest increase: ${incs[0].c.name}, up ${millions(incs[0].d)}.`);
    if (parts.length) added = parts.join(' ');
  }

  const didWell = wentWell[0] ?? (s.saved > 0 ? 'You put money aside this month.' : 'No savings recorded this month.');
  const headline = !hasHistory
    ? 'Not enough history yet to compare months.'
    : s.spent <= s.prevSpent ? 'You spent less than last month.' : 'You spent more than last month.';
  if (!hasHistory) tips.push('Add another month to the sheet to see comparisons.');
  return { headline, wentWell, watchOut, tips, didWell, added, source: 'Snowball review' };
}

export const RulesAnalyst: Analyst = {
  async monthlyReview(s) {
    return rulesReview(s);
  },
  async compareFile(file, entries) {
    return matchRows(file, entries);
  },
};
