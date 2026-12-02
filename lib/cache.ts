type Entry = { value: unknown; exp: number };

const memory = new Map<string, Entry>();

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memory.get(key);
  if (hit && hit.exp > Date.now()) return hit.value as T;
  const value = await load();
  memory.set(key, { value, exp: Date.now() + ttlMs });
  return value;
}

export function cacheClear() {
  memory.clear();
}
