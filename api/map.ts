import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authorize } from './_auth';

// Looks at the first rows of each tab and says which column is which.
// The AI only picks column numbers. Dates and amounts are read by the app's own code.
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

const schema = {
  type: 'OBJECT',
  properties: {
    tabs: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          kind: { type: 'STRING', enum: ['savings', 'spending', 'skip'] },
          layout: { type: 'STRING', enum: ['transactions', 'monthly'] },
          date: { type: 'INTEGER' },
          amount: { type: 'INTEGER' },
          item: { type: 'INTEGER' },
          category: { type: 'INTEGER' },
          goal: { type: 'INTEGER' },
          income: { type: 'INTEGER' },
          note: { type: 'INTEGER' },
          why: { type: 'STRING' },
        },
        required: ['name', 'kind', 'layout', 'date', 'amount', 'item', 'category', 'goal', 'income', 'note', 'why'],
      },
    },
  },
  required: ['tabs'],
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!(await authorize(req))) return res.status(401).json({ error: 'unauthorized' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(200).json({ error: 'not_configured' });
  const body = typeof req.body === 'string' ? safe(req.body) : req.body;
  const tabs = Array.isArray(body?.tabs) ? body.tabs.slice(0, 12) : [];
  if (!tabs.length || JSON.stringify(tabs).length > 60000) return res.status(400).json({ error: 'bad_request' });
  const prompt = [
    'Each tab below is the first rows of a spreadsheet tab, as arrays of cell text. Row 0 is usually the header. Column numbers start at 0.',
    'For each tab say: kind = savings (money put aside, deposits, investments, monthly savings), spending (purchases, expenses) or skip (anything else, such as summaries).',
    'layout = monthly if each row is one whole month (month names or month dates, with a total for that month), otherwise transactions (one row per purchase or deposit).',
    'Give the column number for date, amount, item (what it was), category (group or holding), goal (savings goal for the month), income (income for the month) and note (free text note). Use -1 when a column does not exist. date and amount must be real columns for any tab that is not skip.',
    'Amounts are in Toman. If there are several amount columns, pick the one that is the amount of that row, not a running total or a percentage.',
    'why = one short plain sentence about how you decided.',
    'Tabs (JSON):',
    JSON.stringify(tabs),
  ].join('\n');
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 } }),
    });
    if (!r.ok) return res.status(200).json({ error: 'upstream', status: r.status });
    const data = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const parsed = safe(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '');
    if (!parsed?.tabs) return res.status(200).json({ error: 'invalid' });
    return res.status(200).json({ tabs: parsed.tabs });
  } catch {
    return res.status(200).json({ error: 'unavailable' });
  }
}

function safe(s: string) {
  try { return JSON.parse(s); } catch { return null; }
}
