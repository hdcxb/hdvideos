import { RECENT_MAX_ITEMS, STORAGE_KEYS } from '../constants/player';

export interface RecentItem {
  id: string;
  title: string;
  catLabel?: string;
  seriesLabel?: string;
  mediaType?: 'video' | 'audio';
  pos: number;
  duration?: number;
  updatedAt?: number;
}

export const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage quota / privacy mode errors
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  },
};

export function readRecent(): RecentItem[] {
  const raw = storage.get(STORAGE_KEYS.recent);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.pos === 'number' &&
        Number.isFinite(item.pos)
    );
  } catch {
    return [];
  }
}

export function removeFromRecent(id: string): void {
  const next = readRecent().filter((item) => item.id !== id);
  storage.set(STORAGE_KEYS.recent, JSON.stringify(next));
}

export function upsertRecent(entry: RecentItem): void {
  const next = [entry, ...readRecent().filter((item) => item.id !== entry.id)].slice(
    0,
    RECENT_MAX_ITEMS
  );
  storage.set(STORAGE_KEYS.recent, JSON.stringify(next));
}

export function clearRecent(): void {
  storage.remove(STORAGE_KEYS.recent);
}

const getPosKey = (id: string) => `${STORAGE_KEYS.posPrefix}${id}`;

export function getSavedPos(id: string): number {
  const saved = Number(storage.get(getPosKey(id)) || '0');
  return Number.isFinite(saved) && saved > 0 ? saved : 0;
}

export function savePos(id: string, pos: number): void {
  storage.set(getPosKey(id), String(Math.floor(pos)));
}

export function clearPos(id: string): void {
  storage.remove(getPosKey(id));
}

export function formatClockTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function parseTimeToken(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  const secMatch = s.match(/^(\d+(?:\.\d+)?)s?$/i);
  if (secMatch) {
    const val = Number(secMatch[1]);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  const clockMatch = s.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (clockMatch) {
    const h = clockMatch[1] ? Number(clockMatch[1]) : 0;
    const m = Number(clockMatch[2]);
    const sec = Number(clockMatch[3]);
    const val = h * 3600 + m * 60 + sec;
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  return null;
}

export function parseTimeRange(url: URL): { start: number | null; end: number | null } {
  let raw = url.searchParams.get('t');
  if (raw === null && url.hash) {
    const hashMatch = url.hash.match(/^#t=([^&]+)/i);
    if (hashMatch) {
      try {
        raw = decodeURIComponent(hashMatch[1]);
      } catch {
        raw = hashMatch[1];
      }
    }
  }
  if (!raw) return { start: null, end: null };
  const parts = raw.split(',');
  const start = parseTimeToken(parts[0] ?? '');
  let end = parts.length >= 2 ? parseTimeToken(parts[1] ?? '') : null;
  if (start !== null && end !== null && end <= start) {
    end = null;
  }
  return { start, end };
}
