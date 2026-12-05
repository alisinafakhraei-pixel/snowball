import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { currentMonth } from './dates';
import { syncSheet, type SyncError } from './sync';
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
}

const KEY = 'snowball-state-v1';
const initial: Persisted = {
  sheetUrl: null, sheetId: null,
  mapping: { savingsTab: 'Savings', spendingTab: 'Spending' },
  calendar: 'persian',
  switches: { review: true, note: true, tips: true, gemini: false },
  entries: [], unparsed: [], syncedAt: null, lastError: null, sample: false,
};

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
  const [month, setMonth] = useState<MonthKey>(() => currentMonth('persian'));
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) {
        try {
          const q = JSON.parse(raw);
          const p = { ...initial, ...q, switches: { ...initial.switches, ...(q.switches ?? {}) } } as Persisted;
          setState(p);
          setMonth(currentMonth(p.calendar));
        } catch {}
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

  const runSync = useCallback(async (id: string, mapping: SheetMapping) => {
    setSyncing(true);
    const r = await syncSheet(id, mapping);
    setSyncing(false);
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
