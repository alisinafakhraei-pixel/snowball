import { toGregorian, toJalaali } from 'jalaali-js';
import { normalizeDigits } from './numbers';
import type { Calendar, MonthKey } from './types';

export const PERSIAN_MONTHS = ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'];
export const GREGORIAN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function persianToIso(jy: number, jm: number, jd: number): string {
  const g = toGregorian(jy, jm, jd);
  return iso(g.gy, g.gm, g.gd);
}

function validGregorian(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function validPersian(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const g = toGregorian(y, m, d);
  const back = toJalaali(g.gy, g.gm, g.gd);
  return back.jy === y && back.jm === m && back.jd === d;
}

/** Parses text like 1405/08/01, 2026-10-23, 23/10/2026. Year 13xx or 14xx means Persian. */
export function parseDate(raw: unknown): string | null {
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return iso(raw.getUTCFullYear(), raw.getUTCMonth() + 1, raw.getUTCDate());
  }
  if (typeof raw !== 'string') return null;
  const s = normalizeDigits(raw).trim();
  const parts = s.split(/[\/\-.\s]+/).filter(Boolean);
  if (parts.length < 3 || !parts.slice(0, 3).every((p) => /^\d+$/.test(p))) return null;
  let [a, b, c] = parts.slice(0, 3).map(Number);
  let y: number, m: number, d: number;
  if (parts[0].length === 4 || a > 31) [y, m, d] = [a, b, c];
  else if (parts[2].length === 4 || c > 31) [y, m, d] = [c, b, a];
  else return null;
  if ((y >= 1300 && y < 1500)) {
    return validPersian(y, m, d) ? persianToIso(y, m, d) : null;
  }
  if (y >= 1900 && y < 2200) return validGregorian(y, m, d) ? iso(y, m, d) : null;
  return null;
}

export function monthOf(isoDate: string, cal: Calendar): MonthKey {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (cal === 'gregorian') return { y, m };
  const j = toJalaali(y, m, d);
  return { y: j.jy, m: j.jm };
}

/** [start, end) ISO range of a month in the chosen calendar. */
export function monthRange(cal: Calendar, k: MonthKey): { start: string; end: string } {
  const next = addMonths(k, 1);
  if (cal === 'gregorian') return { start: iso(k.y, k.m, 1), end: iso(next.y, next.m, 1) };
  return { start: persianToIso(k.y, k.m, 1), end: persianToIso(next.y, next.m, 1) };
}

export function addMonths(k: MonthKey, n: number): MonthKey {
  const idx = k.y * 12 + (k.m - 1) + n;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
}

export const sameMonth = (a: MonthKey, b: MonthKey) => a.y === b.y && a.m === b.m;
export const monthIndex = (k: MonthKey) => k.y * 12 + k.m;

export function monthName(cal: Calendar, k: MonthKey): string {
  return (cal === 'persian' ? PERSIAN_MONTHS : GREGORIAN_MONTHS)[k.m - 1];
}

export function monthLabel(cal: Calendar, k: MonthKey): string {
  return `${monthName(cal, k)} ${k.y}`;
}

/** Today in Asia/Tehran as ISO Gregorian. */
export function todayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return iso(get('year'), get('month'), get('day'));
}

export function currentMonth(cal: Calendar, now: Date = new Date()): MonthKey {
  return monthOf(todayIso(now), cal);
}

export function daysBetween(a: string, b: string): number {
  const t = (s: string) => Date.parse(s + 'T00:00:00Z');
  return Math.abs(t(a) - t(b)) / 86_400_000;
}

const NAME_INDEX: Record<string, number> = {};
GREGORIAN_MONTHS.forEach((n, i) => { NAME_INDEX[n.toLowerCase()] = i + 1; NAME_INDEX[n.slice(0, 3).toLowerCase()] = i + 1; });
NAME_INDEX['sept'] = 9;

/** "October", "Oct", "October 2025". Year is optional. */
export function parseMonthName(raw: unknown): { m: number; y?: number } | null {
  if (typeof raw !== 'string') return null;
  const m = /^\s*([A-Za-z]+)\.?\s*(\d{4})?\s*$/.exec(raw);
  if (!m) return null;
  const idx = NAME_INDEX[m[1].toLowerCase()];
  if (!idx) return null;
  return { m: idx, y: m[2] ? Number(m[2]) : undefined };
}
