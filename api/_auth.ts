import type { VercelRequest } from '@vercel/node';
import { timingSafeEqual } from 'node:crypto';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY;

function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function isOwner(code: string | undefined): boolean {
  const real = process.env.OWNER_CODE;
  return !!real && !!code && same(code, real);
}

/** A caller is allowed if it has the owner code or a valid Supabase login. Keeps the AI key from being used by strangers. */
export async function authorize(req: VercelRequest): Promise<boolean> {
  const code = req.headers['x-owner-code'];
  const c = Array.isArray(code) ? code[0] : code;
  if (isOwner(c)) return true;
  if (c) await new Promise((r) => setTimeout(r, 1500)); // a wrong owner code is slowed down
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ') || !SUPABASE_URL || !SUPABASE_KEY) return false;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, authorization: auth } });
    return r.ok;
  } catch {
    return false;
  }
}
