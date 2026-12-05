import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isOwner } from './_auth';

// Gives the owner's sheet link to a device that shows the owner code. Nobody else gets it.
export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  const code = String(req.query.code ?? '');
  const url = process.env.OWNER_SHEET_URL;
  if (!isOwner(code) || !url) return res.status(403).json({ error: 'forbidden' });
  return res.status(200).json({ sheetUrl: url });
}
