import { useEffect, useState } from 'react';
import { RulesAnalyst } from './analyst';
import { GeminiAnalyst } from './gemini';
import { useStore } from './store';
import type { MonthSummary, Review } from './types';

export function useReview(s: MonthSummary): Review | null {
  const { state } = useStore();
  const useAi = state.switches.gemini;
  const [r, setR] = useState<Review | null>(null);
  useEffect(() => {
    let live = true;
    (useAi ? GeminiAnalyst : RulesAnalyst).monthlyReview(s).then((x) => live && setR(x));
    return () => { live = false; };
  }, [s, useAi]);
  return r;
}
