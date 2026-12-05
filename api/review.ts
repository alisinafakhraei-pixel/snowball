import type { VercelRequest, VercelResponse } from '@vercel/node';

// Optional Gemini review. The key lives only in the GEMINI_API_KEY environment variable.
// Only monthly aggregates arrive here, never whole sheets. All numbers come from the app.
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

const schema = {
  type: 'OBJECT',
  properties: {
    headline: { type: 'STRING' },
    wentWell: { type: 'ARRAY', items: { type: 'STRING' } },
    watchOut: { type: 'ARRAY', items: { type: 'STRING' } },
    tips: { type: 'ARRAY', items: { type: 'STRING' } },
    didWell: { type: 'STRING' },
    added: { type: 'STRING' },
  },
  required: ['headline', 'wentWell', 'watchOut', 'tips', 'didWell', 'added'],
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(200).json({ error: 'not_configured' });
  if (req.method === 'GET' && req.query.test === '1') {
    // temporary check that the key and model work; returns no key and no text
    const t = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with the word ok.' }] }] }) });
    const body = await t.text();
    return res.status(200).json({ status: t.status, model: MODEL, hint: t.ok ? 'works' : body.slice(0, 200).replace(key, '') });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body;
  if (!body || typeof body !== 'object' || JSON.stringify(body).length > 20000) return res.status(400).json({ error: 'bad_request' });
  const prompt = [
    'You review one month of personal finances in Toman. Use only the figures given. Do not invent numbers.',
    'Write short, plain sentences in sentence case. No emoji, no em dashes. This is a summary of the data, not financial advice.',
    'Data (JSON):',
    JSON.stringify(body),
  ].join('\n');
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.3 } }),
    });
    if (!r.ok) return res.status(200).json({ error: 'upstream', status: r.status });
    const data = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = safeParse(text);
    if (!parsed) return res.status(200).json({ error: 'invalid' });
    return res.status(200).json({ review: parsed, model: MODEL });
  } catch {
    return res.status(200).json({ error: 'unavailable' });
  }
}

function safeParse(s: string) {
  try { return JSON.parse(s); } catch { return null; }
}
