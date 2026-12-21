import { SITE } from '../../site.config.mjs';

const JMY_BASE = SITE.jmyBaseUrl.replace(/\/+$/, '');

/**
 * 本地 http://localhost / 127.0.0.1 开发预览时，f.hdcxb.net 不返回 CORS 头，
 * 改走 Vite 本地代理 /__media（代理目标为 /jmy，同时支持 jmy/hdjmy 与 jmy/电子书有声书）；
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

export async function fetchMediaBytes(
  url: string,
  onProgress?: (pct: number | null, loaded: number, total: number) => void,
  signal?: AbortSignal
): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(resolveFetchableMediaUrl(url), { signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const total = Number(res.headers.get('content-length') || '0');
  let bytes: Uint8Array<ArrayBuffer>;

  if (res.body) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onProgress?.(total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : null, loaded, total);
      }
    }

    bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    const ab = await res.arrayBuffer();
    bytes = new Uint8Array(ab);
    onProgress?.(100, bytes.byteLength, bytes.byteLength);
  }

  return bytes;
}

export async function fetchPdfBytes(
  url: string,
  onProgress?: (pct: number | null, loaded: number, total: number) => void,
  signal?: AbortSignal
): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = await fetchMediaBytes(url, onProgress, signal);
  // 校验 PDF 文件头（允许前 1024 字节内出现 %PDF-）
  const headLen = Math.min(1024, bytes.byteLength);
  let header = '';
  for (let i = 0; i < headLen; i++) {
    header += String.fromCharCode(bytes[i]);
  }
  if (!header.includes('%PDF-')) {
    throw new Error('返回内容不是有效的 PDF 文件');
  }
  return bytes;
}

export function triggerBlobDownload(
  bytes: Uint8Array | Blob,
  filename: string,
  mimeType = 'application/pdf'
): void {
  const blob =
    bytes instanceof Blob
      ? bytes
      : new Blob([bytes.slice()], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}

export async function downloadMediaFile(
  url: string,
  filename: string,
  mimeType = 'application/octet-stream',
  onProgress?: (pct: number | null) => void
): Promise<void> {
  const bytes =
    mimeType === 'application/pdf'
      ? await fetchPdfBytes(url, (pct) => onProgress?.(pct))
      : await fetchMediaBytes(url, (pct) => onProgress?.(pct));
  triggerBlobDownload(bytes, filename, mimeType);
}

export function bindMediaDownloadButtons(root: ParentNode = document): void {
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-pdf-download], [data-media-download]');
  buttons.forEach((btn) => {
    if (btn.dataset.downloadBound === '1') return;
    btn.dataset.downloadBound = '1';
    const originalLabel = btn.textContent || '下载';

    btn.addEventListener('click', async () => {
      const url = btn.dataset.url || '';
      const filename = btn.dataset.filename || 'download';
      const mimeType = btn.dataset.mime || (btn.hasAttribute('data-pdf-download') ? 'application/pdf' : 'application/octet-stream');
      if (!url || btn.disabled) return;

      btn.disabled = true;
      btn.textContent = '下载中...';
      try {
        await downloadMediaFile(url, filename, mimeType, (pct) => {
          btn.textContent = pct !== null ? `下载中 ${pct}%` : '下载中...';
        });
        btn.textContent = '已下载';
        window.setTimeout(() => {
          btn.textContent = originalLabel;
          btn.disabled = false;
        }, 1800);
      } catch {
        btn.textContent = '下载失败';
        window.setTimeout(() => {
          btn.textContent = originalLabel;
          btn.disabled = false;
        }, 2200);
      }
    });
  });
}
