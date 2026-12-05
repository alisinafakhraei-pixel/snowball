import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { currentMonth } from './dates';
import { syncSheet, type SyncError } from './sync';
import { extractSheetId } from './sheet';
import { AppState } from 'react-native';
import type { ThemeChoice, AccentKey } from '../ui/theme';
import type { Calendar, Entry, MonthKey, SheetMapping, Unparsed } from './types';

export interface Switches { review: boolean; note: boolean; tips: boolean; gemini: boolean }

export interface Persisted {
  sheetUrl: string | null;
  sheetId: string | null;
  mapping: SheetMapping;
  calendar: Calendar;
  switches: Switches;
  entries: Entry[];
  unparsed: Unparsed[];
  syncedAt: string | null;
  lastError: SyncError | null;
  sample: boolean;
  theme: ThemeChoice;
  accent: AccentKey;
  aiMigrated: boolean;
}

const KEY = 'snowball-state-v1';
// Personal build: the sheet is set in the build settings so the app opens straight to Home.
const DEFAULT_URL = process.env.EXPO_PUBLIC_SHEET_URL ?? '';
const DEFAULT_MAP = { savingsTab: process.env.EXPO_PUBLIC_SAVINGS_TAB ?? 'Saving', spendingTab: process.env.EXPO_PUBLIC_SPENDING_TAB ?? 'Spending' };
const POLL_MS = 60_000;
const initial: Persisted = {
  sheetUrl: null, sheetId: null,
  mapping: DEFAULT_MAP,
  calendar: 'gregorian',
  switches: { review: true, note: true, tips: true, gemini: true },
  entries: [], unparsed: [], syncedAt: null, lastError: null, sample: false, theme: 'dark', accent: 'blue', aiMigrated: true,
};

function withDefaultSheet(p: Persisted): Partial<Persisted> {
  const r = extractSheetId(DEFAULT_URL);
  return r.ok ? { sheetUrl: DEFAULT_URL, sheetId: r.id, mapping: DEFAULT_MAP } : {};
}

interface Ctx {
  ready: boolean;
  state: Persisted;
  month: MonthKey;
  setMonth: (m: MonthKey) => void;
  syncing: boolean;
  update: (p: Partial<Persisted>) => void;
  connect: (url: string, id: string, mapping: SheetMapping) => Promise<boolean>;
  sync: () => Promise<boolean>;
  disconnect: () => void;
  useSample: (entries: Entry[]) => void;
}

const StoreCtx = createContext<Ctx>(null as unknown as Ctx);
export const useStore = () => useContext(StoreCtx);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [month, setMonth] = useState<MonthKey>(() => currentMonth('gregorian'));
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) {
        try {
          const q = JSON.parse(raw);
          const p = { ...initial, ...q, calendar: 'gregorian', switches: { ...initial.switches, ...(q.switches ?? {}), gemini: q.aiMigrated ? (q.switches?.gemini ?? true) : true }, aiMigrated: true } as Persisted;
          if (DEFAULT_URL && !p.sheetId) Object.assign(p, withDefaultSheet(p));
          if (p.sample) Object.assign(p, { sample: false, entries: [] });
          setState(p);
          setMonth(currentMonth(p.calendar));
        } catch {}
      }
      else if (DEFAULT_URL) {
        const p = { ...initial, ...withDefaultSheet(initial) };
        setState(p);
      }
    }).finally(() => setReady(true));
  }, []);

  const save = useCallback((next: Persisted) => {
    setState(next);
    ref.current = next;
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const update = useCallback((p: Partial<Persisted>) => {
    const cal = p.calendar;
    save({ ...ref.current, ...p });
    if (cal && cal !== ref.current.calendar) setMonth(currentMonth(cal));
  }, [save]);

  const runSync = useCallback(async (id: string, mapping: SheetMapping, silent = false) => {
    if (!silent) setSyncing(true);
    const r = await syncSheet(id, mapping);
    if (!silent) setSyncing(false);
    if (r.ok) {
      save({ ...ref.current, entries: r.entries, unparsed: r.unparsed, syncedAt: new Date().toISOString(), lastError: null, sample: false });
      return true;
    }
    // keep previous cache on failure
    save({ ...ref.current, lastError: r.error ?? 'unavailable' });
    return false;
  }, [save]);

  const connect = useCallback(async (url: string, id: string, mapping: SheetMapping) => {
    save({ ...ref.current, sheetUrl: url, sheetId: id, mapping });
    return runSync(id, mapping);
  }, [save, runSync]);

  const sync = useCallback(async () => {
    const s = ref.current;
    if (!s.sheetId) return false;
    return runSync(s.sheetId, s.mapping);
  }, [runSync]);

  const disconnect = useCallback(() => {
    save({ ...initial, calendar: ref.current.calendar, switches: ref.current.switches });
  }, [save]);

  const useSample = useCallback((entries: Entry[]) => {
    save({ ...ref.current, entries, unparsed: [], syncedAt: new Date().toISOString(), lastError: null, sample: true, sheetId: null, sheetUrl: null });
  }, [save]);

  // keep in step with the sheet: every minute while open, and when the app comes back
  useEffect(() => {
    if (!ready || !state.sheetId) return;
    const tick = () => { if (!ref.current.sheetId) return; runSync(ref.current.sheetId, ref.current.mapping, true); };
    const timer = setInterval(tick, POLL_MS);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') tick(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [ready, state.sheetId, runSync]);

  // sync on app open
  const opened = useRef(false);
  useEffect(() => {
    if (ready && !opened.current && state.sheetId) {
      opened.current = true;
      sync();
    }
  }, [ready, state.sheetId, sync]);

  const value = useMemo(() => ({ ready, state, month, setMonth, syncing, update, connect, sync, disconnect, useSample }), [ready, state, month, syncing, update, connect, sync, disconnect, useSample]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
