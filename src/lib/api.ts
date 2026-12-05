// Every call to our own functions carries the login token or the owner code, so only known people can use the AI key.
const BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';

let provider: () => Promise<Record<string, string>> = async () => ({});
export function setAuthProvider(fn: () => Promise<Record<string, string>>) { provider = fn; }

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const extra = await provider();
  return fetch(`${BASE}${path}`, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), ...extra } });
}
