import { useEffect, useState } from 'react';
import { RulesAnalyst } from './analyst';
import type { MonthSummary, Review } from './types';

export function useReview(s: MonthSummary): Review | null {
  const [r, setR] = useState<Review | null>(null);
  useEffect(() => {
    let live = true;
    RulesAnalyst.monthlyReview(s).then((x) => live && setR(x));
    return () => { live = false; };
  }, [s]);
  return r;
}
