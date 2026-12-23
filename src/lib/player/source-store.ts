import { SITE } from '../../../site.config.mjs';
import { STORAGE_KEYS } from '../../constants/player';
import { storage } from '../player-storage';

export type MediaSourceId = 'wasabi' | 'vp' | 'f';
export type SourceMode = 'auto' | MediaSourceId;
export type MediaKind = 'video' | 'audio';
export type TimeBucket = 'morning' | 'peak';
export type ProbeResult = 'ok' | 'fail' | 'cors-opaque';

export interface MediaSource {
  id: MediaSourceId;
  label: string;
  jmyBaseUrl: string;
}

interface SourceRecord {
  id: MediaSourceId;
  ts: number;
  bucket: TimeBucket;
}

type SourceRecordMap = Partial<Record<MediaKind, SourceRecord>>;

const FAILURE_COOLDOWN_MS = 10 * 60 * 1000;
const LAST_GOOD_TTL_MS = 2.5 * 60 * 60 * 1000;
const PROBE_RANGE_BYTES = 128 * 1024;
const CANONICAL_JMY_BASE = SITE.jmyBaseUrl.replace(/\/+$/, '');

export const MEDIA_SOURCES = SITE.mediaSources as readonly MediaSource[];
const SOURCE_MAP = new Map<MediaSourceId, MediaSource>(MEDIA_SOURCES.map((s) => [s.id, s]));

function isMediaSourceId(value: string | null | undefined): value is MediaSourceId {
  return Boolean(value && SOURCE_MAP.has(value as MediaSourceId));
}

function isMediaKind(value: string): value is MediaKind {
  return value === 'video' || value === 'audio';
}

function isTimeBucket(value: unknown): value is TimeBucket {
  return value === 'morning' || value === 'peak';
}

function getSessionValue(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function setSessionValue(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function removeSessionValue(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function readRecordMap(raw: string | null): SourceRecordMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: SourceRecordMap = {};
    for (const [kind, rec] of Object.entries(parsed)) {
      if (!isMediaKind(kind) || !rec || typeof rec !== 'object') continue;
      const { id, ts, bucket } = rec as Record<string, unknown>;
      if (
        typeof id === 'string' &&
        isMediaSourceId(id) &&
        typeof ts === 'number' &&
        Number.isFinite(ts) &&
        isTimeBucket(bucket)
      ) {
        out[kind] = { id, ts, bucket };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function readFailures(now = Date.now()): Partial<Record<MediaSourceId, number>> {
  const raw = getSessionValue(STORAGE_KEYS.sourceFailures);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const active: Partial<Record<MediaSourceId, number>> = {};
    for (const [id, ts] of Object.entries(parsed)) {
      if (isMediaSourceId(id) && typeof ts === 'number' && Number.isFinite(ts)) {
        if (now - ts < FAILURE_COOLDOWN_MS) active[id] = ts;
      }
    }
    return active;
  } catch {
    return {};
  }
}

function writeFailures(failures: Partial<Record<MediaSourceId, number>>): void {
  if (Object.keys(failures).length === 0) {
    removeSessionValue(STORAGE_KEYS.sourceFailures);
    return;
  }
  setSessionValue(STORAGE_KEYS.sourceFailures, JSON.stringify(failures));
}

export function isSourceMode(value: string | undefined): value is SourceMode {
  return value === 'auto' || isMediaSourceId(value);
}

export function getForwardBufferEnd(el: HTMLMediaElement): number {
  const cur = el.currentTime;
  for (let i = 0; i < el.buffered.length; i++) {
    if (el.buffered.start(i) <= cur + 0.1 && cur <= el.buffered.end(i)) {
      return el.buffered.end(i);
    }
  }
  return cur;
}

export function getTimeBucket(now = new Date()): TimeBucket {
  const beijingHour = (now.getUTCHours() + 8) % 24;
  return beijingHour < 12 ? 'morning' : 'peak';
}

export function getStartupTimeoutMs(now = new Date()): number {
  return getTimeBucket(now) === 'morning' ? 6000 : 10000;
}

export function getSourceLabel(id: MediaSourceId): string {
  return SOURCE_MAP.get(id)?.label || id;
}

export function rewriteMediaUrl(canonicalUrl: string, sourceId: MediaSourceId): string {
  const target = SOURCE_MAP.get(sourceId);
  if (!target || !canonicalUrl.startsWith(CANONICAL_JMY_BASE)) return canonicalUrl;
  return `${target.jmyBaseUrl.replace(/\/+$/, '')}${canonicalUrl.slice(CANONICAL_JMY_BASE.length)}`;
}

export function getDefaultSourceOrder(
  kind: MediaKind = 'video',
  now = new Date()
): MediaSourceId[] {
  if (kind === 'audio') return ['wasabi', 'vp', 'f'];
  return getTimeBucket(now) === 'morning' ? ['wasabi', 'vp', 'f'] : ['vp', 'f', 'wasabi'];
}

export function getSourceMode(): SourceMode {
  const raw = storage.get(STORAGE_KEYS.sourceMode);
  return raw === 'auto' || isMediaSourceId(raw) ? raw : 'auto';
}

export function setSourceMode(mode: SourceMode): void {
  storage.set(STORAGE_KEYS.sourceMode, mode);
}

export function markSourceSuccess(
  id: MediaSourceId,
  kind: MediaKind = 'video',
  now = Date.now()
): void {
  const entry: SourceRecord = { id, ts: now, bucket: getTimeBucket(new Date(now)) };
  const sessionMap = readRecordMap(getSessionValue(STORAGE_KEYS.sessionGoodSource));
  sessionMap[kind] = entry;
  setSessionValue(STORAGE_KEYS.sessionGoodSource, JSON.stringify(sessionMap));

  const lastMap = readRecordMap(storage.get(STORAGE_KEYS.lastGoodSource));
  lastMap[kind] = entry;
  storage.set(STORAGE_KEYS.lastGoodSource, JSON.stringify(lastMap));

  const failures = readFailures(now);
  if (failures[id] !== undefined) {
    delete failures[id];
    writeFailures(failures);
  }
}

export function markSourceFailed(id: MediaSourceId): void {
  const failures = readFailures();
  failures[id] = Date.now();
  writeFailures(failures);
}

export function clearSourceFailures(): void {
  removeSessionValue(STORAGE_KEYS.sourceFailures);
}

export function getAutoSourceOrder(kind: MediaKind = 'video', now = new Date()): MediaSourceId[] {
  const order = getDefaultSourceOrder(kind, now);
  const bucket = getTimeBucket(now);
  const sessionRec = readRecordMap(getSessionValue(STORAGE_KEYS.sessionGoodSource))[kind];
  const lastRec = readRecordMap(storage.get(STORAGE_KEYS.lastGoodSource))[kind];
  const preferred =
    sessionRec && sessionRec.bucket === bucket
      ? sessionRec.id
      : lastRec && lastRec.bucket === bucket && now.getTime() - lastRec.ts < LAST_GOOD_TTL_MS
        ? lastRec.id
        : null;

  if (preferred) {
    const idx = order.indexOf(preferred);
    if (idx > 0) {
      order.splice(idx, 1);
      order.unshift(preferred);
    }
  }

  const failures = readFailures(now.getTime());
  const healthy = order.filter((id) => failures[id] === undefined);
  const cooling = order
    .filter((id) => failures[id] !== undefined)
    .sort((a, b) => (failures[a] ?? 0) - (failures[b] ?? 0));
  return [...healthy, ...cooling];
}

function getExpectedProbeBytes(res: Response): number {
  const cr = res.headers.get('content-range');
  const rangeMatch = cr?.match(/bytes\s+(\d+)-(\d+)\/(\d+|\*)/i);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      return Math.min(PROBE_RANGE_BYTES, end - start + 1);
    }
  }
  const cl = Number(res.headers.get('content-length'));
  if (Number.isFinite(cl) && cl > 0) {
    return Math.min(PROBE_RANGE_BYTES, cl);
  }
  return PROBE_RANGE_BYTES;
}

export async function probeSourceRange(
  url: string,
  timeoutMs = 4000,
  externalSignal?: AbortSignal
): Promise<ProbeResult> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal?.aborted) return 'fail';
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Range: `bytes=0-${PROBE_RANGE_BYTES - 1}` },
      cache: 'no-store',
      mode: 'cors',
      signal: controller.signal,
    });
    if (res.status !== 206) {
      void res.body?.cancel().catch(() => {});
      return 'fail';
    }
    const expectedBytes = getExpectedProbeBytes(res);
    let bytesRead = 0;
    const reader = res.body?.getReader?.();
    if (reader) {
      while (bytesRead < expectedBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) bytesRead += value.byteLength;
      }
      if (bytesRead >= expectedBytes) {
        void reader.cancel().catch(() => {});
      }
    } else {
      const buf = await res.arrayBuffer();
      bytesRead = buf.byteLength;
    }
    return bytesRead >= expectedBytes ? 'ok' : 'fail';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'fail';
    if (err instanceof TypeError) {
      return typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'fail'
        : 'cors-opaque';
    }
    return 'fail';
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
