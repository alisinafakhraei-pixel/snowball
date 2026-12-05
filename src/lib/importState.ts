import type { Finding } from './types';

export interface ImportResult {
  fileName: string;
  fileRows: number;
  skipped: number;
  matched: number;
  findings: Finding[];
}

let picked: { name: string; uri: string; file?: File | Blob; mime?: string } | null = null;
let result: ImportResult | null = null;
export const importState = {
  setPicked: (p: typeof picked) => { picked = p; result = null; },
  getPicked: () => picked,
  setResult: (r: ImportResult | null) => { result = r; },
  getResult: () => result,
};
