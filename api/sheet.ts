import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authorize } from './_auth';

// Reads a public Google Sheet. The host is fixed to docs.google.com and only a
// validated spreadsheet id and tab name are ever sent on. No arbitrary URLs.
const HOST = 'https://docs.google.com';
const ID_RE = /^[a-zA-Z0-9_-]{20,}$/;

async function get(url: string) {
  const r = await fetch(url, { redirect: 'manual', headers: { 'user-agent': 'snowball' } });
  return r;
}

function tabsFromHtml(html: string): string[] {
  const out: string[] = [];
  const re = /id="sheet-button-\d+"[^>]*>\s*<a[^>]*>([^<]+)<\/a>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push(decode(m[1].trim()));
  return out;
}
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  if (!(await authorize(req))) return res.status(401).json({ error: 'unauthorized' });
  const id = String(req.query.id ?? '');
  const tab = req.query.tab === undefined ? undefined : String(req.query.tab).slice(0, 100);
  const gid = req.query.gid === undefined ? undefined : String(req.query.gid);
  if (gid !== undefined && !/^\d{1,12}$/.test(gid)) return res.status(400).json({ error: 'wrong_link' });
  if (!ID_RE.test(id)) return res.status(400).json({ error: 'wrong_link' });
  try {
    if (!tab && gid === undefined && req.query.first !== '1') {
      const r = await get(`${HOST}/spreadsheets/d/${id}/htmlview`);
      if (r.status >= 300 && r.status < 400) return res.status(200).json({ error: 'not_public' });
      if (r.status === 404) return res.status(200).json({ error: 'wrong_link' });
      if (r.status === 401 || r.status === 403) return res.status(200).json({ error: 'not_public' });
      if (!r.ok) return res.status(200).json({ error: 'unavailable', status: r.status });
      return res.status(200).json({ tabs: tabsFromHtml(await r.text()) });
    }
    const which = tab ? `&sheet=${encodeURIComponent(tab)}` : gid !== undefined ? `&gid=${gid}` : '';
    const url = `${HOST}/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${which}`;
    const r = await get(url);
    if (r.status >= 300 && r.status < 400) return res.status(200).json({ error: 'not_public' });
    if (r.status === 404) return res.status(200).json({ error: 'wrong_link' });
    if (r.status === 401 || r.status === 403) return res.status(200).json({ error: 'not_public' });
    if (!r.ok) return res.status(200).json({ error: r.status === 400 ? 'missing_tab' : 'unavailable', status: r.status });
    const type = r.headers.get('content-type') ?? '';
    if (!type.includes('csv') && !type.includes('text/plain')) return res.status(200).json({ error: 'not_public' });
    return res.status(200).json({ csv: await r.text() });
  } catch {
    return res.status(200).json({ error: 'unavailable' });
  }
}
