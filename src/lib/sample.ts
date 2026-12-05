import { addMonths, currentMonth, monthRange, iso } from './dates';
import type { Entry } from './types';

/** Clearly labelled sample rows so the app can be explored before a sheet is connected. */
export function sampleEntries(): Entry[] {
  const now = currentMonth('gregorian');
  const out: Entry[] = [];
  const spend: [string, string, number][] = [
    ['Groceries', 'Food and groceries', 5_200_000], ['Rent share', 'Home and bills', 9_000_000], ['Lunch', 'Eating out and coffee', 1_900_000],
    ['Coffee', 'Eating out and coffee', 900_000], ['Taxi', 'Transport', 1_400_000],
  ];
  const save: [string, string, number][] = [['Gold coin', 'Gold', 6_000_000], ['Dollars', 'US dollars', 4_000_000], ['Deposit', 'Bank deposit', 5_000_000]];
  let row = 2;
  for (let i = 0; i < 7; i++) {
    const k = addMonths(now, -i);
    const start = monthRange('gregorian', k).start.split('-').map(Number);
    spend.forEach(([item, category, amount], j) => out.push({ type: 'spending', date: iso(start[0], start[1], 2 + j * 4), item, category, amount: amount + ((i * 7 + j * 3) % 5) * 300_000, row: row++ }));
    save.forEach(([item, category, amount], j) => out.push({ type: 'savings', date: iso(start[0], start[1], 3 + j * 6), item, category, amount: amount + ((i + j) % 3) * 1_000_000, row: row++ }));
  }
  return out;
}
