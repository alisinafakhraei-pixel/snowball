import { apiFetch } from './api';
import { parseCsv, parseTab, type TabResult } from './sheet';
import type { Entry, SheetMapping, Unparsed } from './types';

export type SyncError = 'not_public' | 'wrong_link' | 'missing_tab' | 'missing_column' | 'unavailable' | 'offline' | 'unauthorized';

export const ERROR_COPY: Record<SyncError, string> = {
  not_public: 'The sheet is not public. Set General access to Anyone with the link.',
  wrong_link: 'That link does not look like a Google Sheet.',
  missing_tab: 'A tab was not found. Check the tab names.',
  missing_column: 'A column was not found. Check the column names.',
  unavailable: 'Google did not answer. Try again in a moment.',
  offline: 'You are offline.',
  unauthorized: 'Your session ended. Log in again.',
};

async function call(params: Record<string, string>): Promise<{ csv?: string; tabs?: string[]; error?: SyncError }> {
  const q = new URLSearchParams(params).toString();
  try {
    const r = await apiFetch(`/api/sheet?${q}`);
    return await r.json();
  } catch {
    return { error: 'offline' };
  }
}

export async function listTabs(id: string) {
  return call({ id });
}

export interface SyncResult {
  ok: boolean;
  error?: SyncError;
  entries: Entry[];
  unparsed: Unparsed[];
  tabs?: { savings: TabResult; spending: TabResult };
}

/** Reads both tabs. On any failure nothing is returned to cache, so the old cache stays. */
export async function syncSheet(id: string, m: SheetMapping): Promise<SyncResult> {
  const fail = (error: SyncError): SyncResult => ({ ok: false, error, entries: [], unparsed: [] });
  const known = await listTabs(id);
  if (known.error) return fail(known.error);
  if (known.tabs && known.tabs.length) {
    if (!known.tabs.includes(m.savingsTab) || !known.tabs.includes(m.spendingTab)) return fail('missing_tab');
  }
  const [a, b] = await Promise.all([call({ id, tab: m.savingsTab }), call({ id, tab: m.spendingTab })]);
  if (a.error || b.error || a.csv === undefined || b.csv === undefined) return fail((a.error ?? b.error ?? 'unavailable') as SyncError);
  const savings = parseTab(parseCsv(a.csv), m.savingsTab, 'savings');
  const spending = parseTab(parseCsv(b.csv), m.spendingTab, 'spending');
  if (savings.missingColumns.length || spending.missingColumns.length) return { ...fail('missing_column'), tabs: { savings, spending } };
  return { ok: true, entries: [...savings.entries, ...spending.entries], unparsed: [...savings.unparsed, ...spending.unparsed], tabs: { savings, spending } };
}
