import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isOwner } from './_auth';

// Gives the owner's sheet link to a device that shows the owner code. Nobody else gets it.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  const code = String(req.query.code ?? '');
  const url = process.env.OWNER_SHEET_URL;
  if (!isOwner(code) || !url) {
    await new Promise((r) => setTimeout(r, 1500)); // slows down guessing
    return res.status(403).json({ error: 'forbidden' });
  }
  return res.status(200).json({ sheetUrl: url });
}
