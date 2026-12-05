import { describe, it, expect } from 'vitest';
import { parseDate, persianToIso, monthOf, monthRange, todayIso, addMonths } from '../src/lib/dates';
import { parseAmount, millions, shares, toman } from '../src/lib/numbers';
import { extractSheetId, parseCsv, parseTab } from '../src/lib/sheet';
import { summarize, changePct } from '../src/lib/summary';
import { rulesReview, capFor } from '../src/lib/analyst';
import { matchRows } from '../src/lib/compare';
import type { Entry } from '../src/lib/types';

describe('calendar', () => {
  it.each([
    [[1405, 8, 1], '2026-10-23'],
    [[1405, 8, 30], '2026-11-21'],
    [[1405, 9, 1], '2026-11-22'],
    [[1405, 9, 14], '2026-12-05'],
  ])('persian %j -> %s', ([y, m, d], want) => {
    expect(persianToIso(y as number, m as number, d as number)).toBe(want);
  });
  it('parses text in both calendars, any digits', () => {
    expect(parseDate('1405/08/01')).toBe('2026-10-23');
    expect(parseDate('۱۴۰۵/۰۹/۱۴')).toBe('2026-12-05');
    expect(parseDate('2026-11-22')).toBe('2026-11-22');
    expect(parseDate('22/11/2026')).toBe('2026-11-22');
    expect(parseDate('1405/13/01')).toBeNull();
    expect(parseDate('hello')).toBeNull();
  });
  it('month boundaries differ by calendar', () => {
    expect(monthOf('2026-11-21', 'persian')).toEqual({ y: 1405, m: 8 });
    expect(monthOf('2026-11-22', 'persian')).toEqual({ y: 1405, m: 9 });
    expect(monthRange('persian', { y: 1405, m: 8 })).toEqual({ start: '2026-10-23', end: '2026-11-22' });
    expect(addMonths({ y: 1405, m: 1 }, -1)).toEqual({ y: 1404, m: 12 });
  });
  it('uses Tehran for today', () => {
    expect(todayIso(new Date('2026-12-04T21:00:00Z'))).toBe('2026-12-05');
  });
});

describe('numbers', () => {
  it('parses messy amounts', () => {
    expect(parseAmount('۴۰٬۵۰۰٬۰۰۰')).toBe(40500000);
    expect(parseAmount('1,250,000 تومان')).toBe(1250000);
    expect(parseAmount('٣٠٠٠')).toBe(3000);
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
  it('formats millions', () => {
    expect(millions(40_500_000)).toBe('40.5M');
    expect(millions(11_800_000)).toBe('11.8M');
    expect(millions(1_234_567)).toBe('1.23M');
    expect(millions(2_000_000)).toBe('2M');
  });
  it('groups digits', () => {
    expect(toman(115_500_000)).toBe('115,500,000');
    expect(toman(-28_000_000)).toBe('-28,000,000');
    expect(toman(950)).toBe('950');
  });
  it('shares add to 100', () => {
    const s = shares([1, 1, 1]);
    expect(s.reduce((a, b) => a + b, 0)).toBe(100);
    expect(shares([0, 0])).toEqual([0, 0]);
  });
});

describe('sheet', () => {
  const id = 'a'.repeat(30);
  it('accepts only docs.google.com', () => {
    expect(extractSheetId(`https://docs.google.com/spreadsheets/d/${id}/edit#gid=0`)).toEqual({ ok: true, id });
    expect(extractSheetId(`https://evil.example/spreadsheets/d/${id}/edit`)).toEqual({ ok: false, reason: 'wrong_host' });
    expect(extractSheetId(`https://docs.google.com.evil.example/spreadsheets/d/${id}`)).toEqual({ ok: false, reason: 'wrong_host' });
    expect(extractSheetId(`http://docs.google.com/spreadsheets/d/${id}`)).toEqual({ ok: false, reason: 'wrong_host' });
    expect(extractSheetId('nope')).toEqual({ ok: false, reason: 'not_url' });
    expect(extractSheetId('https://docs.google.com/document/d/x')).toEqual({ ok: false, reason: 'no_id' });
  });
  it('parses csv with quotes', () => {
    expect(parseCsv('a,b\n"x, y","say ""hi"""\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']]);
  });
  it('maps columns and flags bad rows', () => {
    const rows = parseCsv('Date,Item,Category,Amount\n1405/08/05,Lunch,Eating out,"۱٬۲۰۰٬۰۰۰"\nbad,Tea,Eating out,5\n1405/08/06,Gold,Gold,x\n,,,\n');
    const r = parseTab(rows, 'Spending', 'spending');
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ date: '2026-10-27', amount: 1200000, row: 2 });
    expect(r.unparsed).toEqual([
      { tab: 'Spending', row: 3, reason: 'Date not understood' },
      { tab: 'Spending', row: 4, reason: 'Amount not a number' },
    ]);
  });
  it('reports missing columns', () => {
    expect(parseTab(parseCsv('Date,Foo\n1,2'), 'Savings', 'savings').missingColumns).toEqual(['item', 'category', 'amount']);
  });
});

const E = (type: Entry['type'], date: string, category: string, amount: number, item = ''): Entry => ({ type, date, category, amount, item, row: 2 });

describe('summary and review', () => {
  const entries: Entry[] = [
    E('spending', '2026-09-10', 'Food', 8_000_000),
    E('spending', '2026-10-10', 'Food', 8_000_000),
    E('spending', '2026-11-10', 'Food', 8_000_000),
    E('spending', '2026-12-01', 'Food', 12_000_000, 'Party'),
    E('spending', '2026-12-02', 'Food', 1_000_000, 'Milk'),
    E('savings', '2026-12-02', 'Gold', 10_000_000),
    E('savings', '2026-12-03', 'Gold', 5_000_000),
    E('savings', '2026-12-04', 'US dollars', 5_000_000),
  ];
  const s = summarize(entries, 'gregorian', { y: 2026, m: 12 });
  it('totals', () => {
    expect(s.spent).toBe(13_000_000);
    expect(s.saved).toBe(20_000_000);
    expect(s.totalSaved).toBe(20_000_000);
    expect(changePct(s.spent, s.prevSpent)).toBe(63);
    expect(changePct(5, 0)).toBeNull();
    expect(s.savingsHistory).toHaveLength(6);
  });
  it('cap is average plus 10 percent rounded up to the next 1M', () => {
    expect(capFor(8_000_000)).toBe(9_000_000);
  });
  it('rules review', () => {
    const r = rulesReview(s);
    expect(r.source).toBe('Snowball review');
    expect(r.wentWell.join()).toContain('3 times');
    expect(r.watchOut.join()).toContain('up 63%');
    expect(r.tips[0]).toBe('Keep Food under 9,000,000 and you keep 4,000,000 more.');
    expect(JSON.stringify(r)).not.toMatch(/—|Gemini/);
  });
  it('skips comparisons with no earlier month', () => {
    const r = rulesReview(summarize([E('spending', '2026-12-01', 'Food', 5)], 'gregorian', { y: 2026, m: 12 }));
    expect(r.headline).toMatch(/Not enough history/);
    expect(r.watchOut).toEqual([]);
  });
});

describe('import compare', () => {
  it('matches by amount within two days, once each', () => {
    const sheet = [E('spending', '2026-12-01', 'Food', 100)];
    const f = matchRows([
      { date: '2026-12-03', amount: 100, item: 'a' },
      { date: '2026-12-02', amount: 100, item: 'b' },
      { date: '2026-12-09', amount: 50, item: 'c' },
    ], sheet);
    expect(f.map((x) => x.row.item)).toEqual(['b', 'c']);
  });
});

import { validateReview } from '../src/lib/gemini';
describe('gemini output validation', () => {
  const ok = { headline: 'h', wentWell: [], watchOut: ['a'], tips: [], didWell: 'd', added: 'x' };
  it('accepts a good review and rejects bad shapes', () => {
    expect(validateReview(ok)).not.toBeNull();
    expect(validateReview({ ...ok, tips: 'no' })).toBeNull();
    expect(validateReview({ ...ok, headline: 'a — b' })).toBeNull();
    expect(validateReview(null)).toBeNull();
  });
});

import { readFileSync } from 'node:fs';
describe('real sheet shape', () => {
  const rows = parseCsv(readFileSync(new URL('./fixtures/saving.csv', import.meta.url), 'utf8'));
  const r = parseTab(rows, 'Saving', 'savings', undefined, '2026-12-05');
  it('reads monthly rows and works out the years', () => {
    expect(r.unparsed).toEqual([]);
    expect(r.entries).toHaveLength(14);
    expect(r.entries[0]).toMatchObject({ date: '2025-10-01', amount: 30_000_000, goal: 30_000_000, note: 'iPhone 17' });
    expect(r.entries[8]).toMatchObject({ date: '2026-07-01', amount: -28_000_000 });
    expect(r.entries[13]).toMatchObject({ date: '2026-12-01', amount: 115_500_000, income: 247_700_000 });
  });
  it('total saved matches the sheet', () => {
    expect(r.entries.reduce((a, e) => a + e.amount, 0)).toBe(1_043_100_000);
    const s = summarize(r.entries, 'gregorian', { y: 2026, m: 12 });
    expect(s.saved).toBe(115_500_000);
    expect(s.goal).toBe(173_390_000);
    expect(s.totalSaved).toBe(1_043_100_000);
  });
  it('maps the Spending headers', () => {
    const sp = parseTab(parseCsv('Date,Amount (toman),Item,Type,Category,Payment Method\n1405/09/10,"۱٬۲۰۰٬۰۰۰",Lunch,Need,Food,Card'), 'Spending', 'spending');
    expect(sp.missingColumns).toEqual([]);
    expect(sp.entries[0]).toMatchObject({ category: 'Food', item: 'Lunch', amount: 1200000, date: '2026-12-01' });
  });
});

import { estSpent } from '../src/lib/summary';
describe('estimated spending', () => {
  it('is income minus saved, zero without income', () => {
    expect(estSpent([{ ...E('savings', '2026-12-01', 'Savings', 115_500_000), income: 247_700_000 }])).toBe(132_200_000);
    expect(estSpent([E('savings', '2026-12-01', 'Savings', 5)])).toBe(0);
  });
});

import { validateMapping, parseMapped } from '../src/lib/sheet';
import { validateActions } from '../src/lib/chat';
describe('AI column mapping', () => {
  const rows = parseCsv('When,Paid,What,Group\n2026-12-01,"1,200,000",Lunch,Food\nbad,5,x,y\n2026-12-02,"2,000,000",Taxi,Transport\n');
  it('clamps column numbers the AI returns and skips tabs with no date or amount', () => {
    expect(validateMapping({ name: 'a', kind: 'spending', layout: 'transactions', date: 0, amount: 9, item: 2, category: 3, goal: -1, income: -1, note: -1 }, 4)?.kind).toBe('skip');
    expect(validateMapping({ name: 'a', kind: 'spending', layout: 'transactions', date: 0, amount: 1, item: 2, category: 3, goal: -1, income: -1, note: -1 }, 4)?.kind).toBe('spending');
  });
  it('reads rows with the mapping and flags unreadable rows', () => {
    const m = validateMapping({ name: 'a', kind: 'spending', layout: 'transactions', date: 0, amount: 1, item: 2, category: 3, goal: -1, income: -1, note: -1 }, 4)!;
    const r = parseMapped(rows, m, '2026-12-05');
    expect(r.entries.map((e) => e.amount)).toEqual([1_200_000, 2_000_000]);
    expect(r.unparsed).toHaveLength(1);
  });
  it('reads a monthly tab with explicit columns', () => {
    const csv = parseCsv(readFileSync(new URL('./fixtures/saving.csv', import.meta.url), 'utf8'));
    const m = validateMapping({ name: 'Saving', kind: 'savings', layout: 'monthly', date: 0, amount: 1, item: -1, category: -1, goal: 2, income: 4, note: 6 }, 7)!;
    const r = parseMapped(csv, m, '2026-12-05');
    expect(r.entries).toHaveLength(14);
    expect(r.entries[13]).toMatchObject({ date: '2026-12-01', amount: 115_500_000, goal: 173_390_000, income: 247_700_000 });
  });
});

describe('chat actions', () => {
  it('keeps only complete rows', () => {
    const ok = validateActions([
      { type: 'spending', date: '2026-12-04', item: 'Groceries', category: 'Food', amount: 2000000 },
      { type: 'spending', date: 'nope', item: 'x', category: 'y', amount: 5 },
      { type: 'other', date: '2026-12-04', item: 'x', category: 'y', amount: 5 },
      { type: 'savings', date: '2026-12-04', item: 'x', category: 'y', amount: 0 },
    ]);
    expect(ok).toEqual([{ type: 'spending', date: '2026-12-04', item: 'Groceries', category: 'Food', amount: 2000000 }]);
    expect(validateActions('x')).toEqual([]);
  });
});
