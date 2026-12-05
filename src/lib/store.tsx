import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import type { AccentKey, ThemeChoice } from '../ui/theme';
import { apiFetch, setAuthProvider } from './api';
import { currentMonth } from './dates';
import { fetchEntries } from './db';
import { extractSheetId } from './sheet';
import { supabase } from './supabase';
import { syncSheet, type SyncError } from './sync';
import type { Calendar, Entry, MonthKey, SheetMapping, Unparsed } from './types';

export interface Switches { review: boolean; note: boolean; tips: boolean; gemini: boolean }

export interface Persisted {
  /** Owner mode reads straight from the owner's Google Sheet. Everyone else reads their own copy from the database. */
  owner: boolean;
  ownerCode: string | null;
  sheetUrl: string | null;
  sheetId: string | null;
  mapping: SheetMapping;
  calendar: Calendar;
  switches: Switches;
  entries: Entry[];
  unparsed: Unparsed[];
  syncedAt: string | null;
  lastError: SyncError | null;
  theme: ThemeChoice;
  accent: AccentKey;
  aiMigrated: boolean;
}

const KEY = 'snowball-state-v1';
const DEFAULT_MAP = { savingsTab: 'Saving', spendingTab: 'Spending' };
const POLL_MS = 60_000;
const initial: Persisted = {
  owner: false, ownerCode: null,
  sheetUrl: null, sheetId: null,
  mapping: DEFAULT_MAP,
  calendar: 'gregorian',
  switches: { review: true, note: true, tips: true, gemini: true },
  entries: [], unparsed: [], syncedAt: null, lastError: null, theme: 'dark', accent: 'blue', aiMigrated: true,
};

interface Ctx {
  ready: boolean;
  state: Persisted;
  session: Session | null;
  /** 'owner' reads the sheet, 'user' reads the database, 'none' means signed out. */
  mode: 'owner' | 'user' | 'none';
  month: MonthKey;
  setMonth: (m: MonthKey) => void;
  syncing: boolean;
  update: (p: Partial<Persisted>) => void;
  connect: (url: string, id: string, mapping: SheetMapping) => Promise<boolean>;
  sync: () => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<{ error?: string; needsConfirm?: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  claimOwner: (code: string) => Promise<boolean>;
  reloadData: () => Promise<boolean>;
}

const StoreCtx = createContext<Ctx>(null as unknown as Ctx);
export const useStore = () => useContext(StoreCtx);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [month, setMonth] = useState<MonthKey>(() => currentMonth('gregorian'));
  const ref = useRef(state);
  ref.current = state;
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  const save = useCallback((next: Persisted) => {
    setState(next);
    ref.current = next;
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  // every call to our functions carries the login token or the owner code
  useEffect(() => {
    setAuthProvider(async () => {
      const h: Record<string, string> = {};
      const tok = sessionRef.current?.access_token;
      if (tok) h.authorization = `Bearer ${tok}`;
      if (ref.current.ownerCode) h['x-owner-code'] = ref.current.ownerCode;
      return h;
    });
  }, []);

  const claimOwner = useCallback(async (code: string) => {
    try {
      const r = await apiFetch(`/api/owner?code=${encodeURIComponent(code.trim())}`);
      if (!r.ok) return false;
      const j = await r.json();
      const id = extractSheetId(String(j.sheetUrl ?? ''));
      if (!id.ok) return false;
      save({ ...ref.current, owner: true, ownerCode: code.trim(), sheetUrl: j.sheetUrl, sheetId: id.id, mapping: DEFAULT_MAP, entries: [], unparsed: [], syncedAt: null, lastError: null });
      return true;
    } catch {
      return false;
    }
  }, [save]);

  // load saved state, the login session, and an owner link if one was opened
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const q = JSON.parse(raw);
          const p = { ...initial, ...q, calendar: 'gregorian', switches: { ...initial.switches, ...(q.switches ?? {}) } } as Persisted;
          // older builds kept the sheet with no owner flag and no code. That device must now claim owner access again.
          if (q.owner === undefined) Object.assign(p, { owner: false, ownerCode: null, sheetId: null, sheetUrl: null, entries: [], unparsed: [], syncedAt: null });
          setState(p);
          ref.current = p;
          setMonth(currentMonth(p.calendar));
        }
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          setSession(data.session);
          sessionRef.current = data.session;
        }
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          const code = new URLSearchParams(window.location.search).get('owner');
          if (code) {
            await claimOwner(code);
            window.history.replaceState(null, '', window.location.pathname);
          }
        }
      } catch {}
      setReady(true);
    })();
  }, [claimOwner]);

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
      save({ ...ref.current, entries: r.entries, unparsed: r.unparsed, syncedAt: new Date().toISOString(), lastError: null });
      return true;
    }
    save({ ...ref.current, lastError: r.error ?? 'unavailable' }); // keep the previous cache
    return false;
  }, [save]);

  const loadDb = useCallback(async (silent = false) => {
    if (!silent) setSyncing(true);
    const r = await fetchEntries();
    if (!silent) setSyncing(false);
    if (r.ok) {
      save({ ...ref.current, entries: r.entries, unparsed: [], syncedAt: new Date().toISOString(), lastError: null });
      return true;
    }
    save({ ...ref.current, lastError: 'unavailable' });
    return false;
  }, [save]);

  const mode: Ctx['mode'] = state.owner && state.sheetId ? 'owner' : session ? 'user' : 'none';
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const refresh = useCallback(async (silent: boolean) => {
    const s = ref.current;
    if (modeRef.current === 'owner' && s.sheetId) return runSync(s.sheetId, s.mapping, silent);
    if (modeRef.current === 'user') return loadDb(silent);
    return false;
  }, [runSync, loadDb]);

  const sync = useCallback(() => refresh(false), [refresh]);
  const reloadData = sync;

  const connect = useCallback(async (url: string, id: string, mapping: SheetMapping) => {
    save({ ...ref.current, sheetUrl: url, sheetId: id, mapping });
    return runSync(id, mapping);
  }, [save, runSync]);

  const signUp: Ctx['signUp'] = useCallback(async (email, password) => {
    if (!supabase) return { error: 'Sign up is not set up.' };
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('already')) return { error: 'That email is already used. Log in instead.' };
      if (m.includes('password')) return { error: 'That password is too weak. Use at least 8 characters.' };
      return { error: 'Could not sign up. Try again.' };
    }
    // an already-used email can come back with no identities and no error
    if (data.user && data.user.identities && data.user.identities.length === 0) return { error: 'That email is already used. Log in instead.' };
    if (!data.session) return { needsConfirm: true };
    setSession(data.session);
    return {};
  }, []);

  const signIn: Ctx['signIn'] = useCallback(async (email, password) => {
    if (!supabase) return { error: 'Log in is not set up.' };
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('confirm')) return { error: 'Confirm your email first. Check your inbox.' };
      return { error: 'Wrong email or password.' };
    }
    setSession(data.session);
    return {};
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    save({ ...initial, theme: ref.current.theme, accent: ref.current.accent, switches: ref.current.switches });
  }, [save]);

  // load the database copy when someone logs in
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || mode !== 'user' || !session) return;
    if (loadedFor.current === session.user.id) return;
    loadedFor.current = session.user.id;
    loadDb();
  }, [ready, mode, session, loadDb]);

  // keep in step: every minute while open, and when the app comes back
  useEffect(() => {
    if (!ready || mode === 'none') return;
    const tick = () => { refresh(true); };
    const timer = setInterval(tick, POLL_MS);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') tick(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [ready, mode, refresh]);

  // sync the owner's sheet on open
  const opened = useRef(false);
  useEffect(() => {
    if (ready && !opened.current && mode === 'owner') {
      opened.current = true;
      refresh(false);
    }
  }, [ready, mode, refresh]);

  const value = useMemo(() => ({ ready, state, session, mode, month, setMonth, syncing, update, connect, sync, signUp, signIn, signOut, claimOwner, reloadData }), [ready, state, session, mode, month, syncing, update, connect, sync, signUp, signIn, signOut, claimOwner, reloadData]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
