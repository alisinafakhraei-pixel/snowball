const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (c) => String(FA.indexOf(c))).replace(/[٠-٩]/g, (c) => String(AR.indexOf(c)));
}

/** Whole Toman from messy text. Returns null when it is not a number. */
export function parseAmount(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.round(raw) : null;
  if (typeof raw !== 'string') return null;
  let s = normalizeDigits(raw).trim();
  if (!s) return null;
  s = s.replace(/تومان|toman/gi, '').replace(/[,٬،\s ]/g, '').replace(/٫/g, '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : null;
}

/** 40500000 -> "40.5M", up to two decimals, no trailing zeros. */
export function millions(n: number): string {
  const v = Math.round((Math.abs(n) / 1_000_000) * 100) / 100;
  return (n < 0 ? '-' : '') + String(v) + 'M';
}

/** Shares in whole percent that add to exactly 100 (largest remainder). */
export function shares(amounts: number[]): number[] {
  const total = amounts.reduce((a, b) => a + b, 0);
  if (total <= 0) return amounts.map(() => 0);
  const raw = amounts.map((a) => (a / total) * 100);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f);
  for (const o of order) {
    if (left <= 0) break;
    floors[o.i] += 1;
    left -= 1;
  }
  return floors;
}

/** Full amount with a comma every three digits: 115500000 -> "115,500,000". */
export function toman(n: number): string {
  const v = Math.round(n);
  return (v < 0 ? '-' : '') + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
