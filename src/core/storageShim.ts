/**
 * Some viewers (in-app file previews, sandboxed iframes without allow-same-origin) throw a
 * SecurityError on any touch of localStorage/sessionStorage, which stopped the game at boot.
 * When that happens, swap in an in-memory Storage so the game runs; saves and settings then
 * last only until the page closes.
 */
class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

function usable(name: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const s = window[name];
    const probe = '__gta_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export let storageIsPersistent = true;

for (const name of ['localStorage', 'sessionStorage'] as const) {
  if (typeof window === 'undefined' || usable(name)) continue;
  if (name === 'localStorage') storageIsPersistent = false;
  try {
    Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true });
  } catch (err) {
    console.warn(`[storage] could not replace ${name}`, err);
  }
}
