import { useMemo } from 'react';
import { useStore } from './store';
import { summarize } from './summary';
import { monthRange } from './dates';

export function useData() {
  const { state, month } = useStore();
  return useMemo(() => {
    const s = summarize(state.entries, state.calendar, month);
    return { s, empty: state.entries.length === 0, monthEmpty: s.saved === 0 && s.spent === 0, range: monthRange(state.calendar, month) };
  }, [state.entries, state.calendar, month]);
}

export function when(iso: string | null): string {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}
