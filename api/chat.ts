import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authorize } from './_auth';

// Chat about the person's own numbers. The key lives only in GEMINI_API_KEY.
// Only monthly aggregates arrive here, never item rows. All numbers come from the app.
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

const SYSTEM = [
  'You are a practical money coach inside a personal savings app. The user keeps monthly savings, goals and income in a Google Sheet. All money is in Toman.',
  'Use only the figures in the data block. Never invent numbers. If something is missing, say what is missing and what the user could add to the sheet.',
  'Write every amount in full with a comma every three digits, for example 115,500,000. Never use M, K, dots or abbreviations for amounts.',
  'Give concrete, specific tips with exact amounts and a clear next step, not general advice. Keep answers short: a few sentences or a short list. Plain language, sentence case, no emoji, no em dashes.',
  'Spending is estimated as income minus saved, when the sheet has no spending rows. Say it is an estimate.',
  'You are not a financial adviser. Add one short line saying so only when you suggest where to put money.',
  'You may propose rows to add to the user\'s own data when they ask you to add or record something and canEdit is true in the data. Put them in actions, one per row: type is savings or spending, date is YYYY-MM-DD (use today from the data for words like today or yesterday), item, category, amount as a whole number of Toman exactly as the user said. Never invent an amount. If the date, amount or type is unclear, ask in reply and leave actions empty. The app shows the rows to the user, who confirms before anything is saved. If canEdit is false, never propose actions and say the data lives in their Google Sheet, so they should add it there.',
  'Always answer with JSON: reply is the text for the user, actions is the list of rows (empty when none).',
].join('\n');

interface Msg { role: 'user' | 'assistant'; text: string }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  const key = process.env.GEMINI_API_KEY;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!(await authorize(req))) return res.status(401).json({ error: 'unauthorized' });
  if (!key) return res.status(200).json({ error: 'not_configured' });
  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body;
  if (!body || typeof body !== 'object' || JSON.stringify(body).length > 30000) return res.status(400).json({ error: 'bad_request' });
  const messages: Msg[] = Array.isArray(body.messages) ? body.messages.slice(-10).filter((m: Msg) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string').map((m: Msg) => ({ role: m.role, text: m.text.slice(0, 2000) })) : [];
  if (!messages.length || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'bad_request' });
  const contents = messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }));
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `${SYSTEM}\n\nData (JSON):\n${JSON.stringify(body.context ?? {})}` }] },
        contents,
        generationConfig: { temperature: 0.3, maxOutputTokens: 1200, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { reply: { type: 'STRING' }, actions: { type: 'ARRAY', items: { type: 'OBJECT', properties: { type: { type: 'STRING', enum: ['savings', 'spending'] }, date: { type: 'STRING' }, item: { type: 'STRING' }, category: { type: 'STRING' }, amount: { type: 'INTEGER' } }, required: ['type', 'date', 'item', 'category', 'amount'] } } }, required: ['reply', 'actions'] } },
      }),
    });
    if (!r.ok) return res.status(200).json({ error: 'upstream', status: r.status });
    const data = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const raw = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
    const out = safeParse(raw);
    if (!out || typeof out.reply !== 'string' || !out.reply) return res.status(200).json({ error: 'empty' });
    return res.status(200).json({ reply: out.reply, actions: Array.isArray(out.actions) ? out.actions.slice(0, 10) : [] });
  } catch {
    return res.status(200).json({ error: 'unavailable' });
  }
}

function safeParse(s: string) {
  try { return JSON.parse(s); } catch { return null; }
}
