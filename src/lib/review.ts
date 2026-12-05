import { useEffect, useState } from 'react';
import { RulesAnalyst } from './analyst';
import { GeminiAnalyst, aggregate } from './gemini';
import { useStore } from './store';
import type { MonthSummary, Review } from './types';

const cache = new Map<string, Review>();

export function useReview(s: MonthSummary): Review | null {
  const { state } = useStore();
  const useAi = state.switches.gemini;
  const key = (useAi ? 'ai:' : 'rules:') + JSON.stringify(aggregate(s)) + s.goal;
  const [r, setR] = useState<Review | null>(cache.get(key) ?? null);
  useEffect(() => {
    let live = true;
    const hit = cache.get(key);
    if (hit) { setR(hit); return; }
    setR(null);
    (useAi ? GeminiAnalyst : RulesAnalyst).monthlyReview(s).then((x) => {
      cache.set(key, x);
      if (live) setR(x);
    });
    return () => { live = false; };
  }, [key]);
  return r;
}
