import { SITE } from '../../site.config.mjs';

export function normalizeBase(raw: string): string {
  return raw.endsWith('/') ? raw : `${raw}/`;
}

export const BASE = normalizeBase(import.meta.env.BASE_URL || '/');
const JMY_BASE = SITE.jmyBaseUrl.replace(/\/+$/, '');

export function encodeMediaPath(relPath: string): string {
  return relPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function buildMediaUrl(baseUrl: string, relPath: string): string {
  const rawBase = baseUrl.replace(/\/+$/, '');
  const u = new URL(rawBase);
  const safeBasePath = u.pathname
    .split('/')
    .map((seg) => {
      if (!seg) return '';
      try {
        return encodeURIComponent(decodeURIComponent(seg));
      } catch {
        return encodeURIComponent(seg);
      }
    })
    .join('/')
    .replace(/\/+$/, '');
  return `${u.origin}${safeBasePath}/${encodeMediaPath(relPath)}`;
}

export function withBase(path: string): string {
  const clean = path.replace(/^\/+/, '');
  return clean ? `${BASE}${clean}` : BASE;
}

export function toDownloadUrl(url: string): string {
  if (!url) return url;
  return `${url}${url.includes('?') ? '&' : '?'}download=1`;
}

/**
 * 本地 http://localhost / 127.0.0.1 开发预览时，f.hdcxb.net 不返回 CORS 头，
 * 改走 Vite 本地代理 /__media（代理目标为 /jmy）；
 * 生产环境 https:// 域名直接直连远端。
 */
export function resolveFetchableMediaUrl(url: string): string {
  if (typeof location === 'undefined') return url;
  const isLocalHttp =
    location.protocol === 'http:' &&
    (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  if (isLocalHttp && url.startsWith(JMY_BASE)) {
    const base = document.documentElement.dataset.base || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}__media${url.slice(JMY_BASE.length)}`;
  }
  return url;
}
