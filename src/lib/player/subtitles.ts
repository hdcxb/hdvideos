import { parseSRT, formatSrtTime, findCueIndex, type SubtitleCue } from '../srt';
import { resolveFetchableMediaUrl, toDownloadUrl } from '../url';
import { STORAGE_KEYS } from '../../constants/player';
import { storage } from '../player-storage';

export interface SubtitleControllerOptions {
  initialUrl: string;
  listEl: HTMLElement | null;
  timelineBtn: HTMLButtonElement | null;
  followBtn: HTMLButtonElement | null;
  downloadLink: HTMLAnchorElement | null;
  getActiveMedia: () => HTMLMediaElement;
  isLocked: () => boolean;
}

export interface SubtitleController {
  load: () => Promise<void>;
  prefetch: (url: string) => void;
  reset: (nextUrl: string) => void;
  syncTime: (time: number) => void;
}

export function createSubtitleController(options: SubtitleControllerOptions): SubtitleController {
  const { listEl, timelineBtn, followBtn, downloadLink, getActiveMedia, isLocked } = options;

  let subtitleUrl = options.initialUrl;
  let cues: SubtitleCue[] = [];
  let cueNodes: HTMLDivElement[] = [];
  let currentCueIdx = -1;
  let subLoaded = false;
  let subLoading = false;
  let subShowTimeline = storage.get(STORAGE_KEYS.subTimeline) === '1';
  let subFollow = storage.get(STORAGE_KEYS.subFollow) !== '0';
  let isUserScrolling = false;
  let userScrollTimer: number | undefined;
  let autoScrollUntil = 0;

  const srtCache = new Map<string, string>();
  const srtInflight = new Map<string, Promise<string>>();

  function fetchSrtText(url: string): Promise<string> {
    const cached = srtCache.get(url);
    if (cached !== undefined) return Promise.resolve(cached);
    const inflight = srtInflight.get(url);
    if (inflight) return inflight;
    const req = fetch(resolveFetchableMediaUrl(url))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        srtCache.set(url, text);
        return text;
      })
      .finally(() => {
        srtInflight.delete(url);
      });
    srtInflight.set(url, req);
    return req;
  }

  function prefetch(url: string): void {
    if (!url || isLocked() || srtCache.has(url) || srtInflight.has(url)) return;
    void fetchSrtText(url).catch(() => {});
  }

  function syncButtons(): void {
    timelineBtn?.setAttribute('aria-pressed', String(subShowTimeline));
    followBtn?.setAttribute('aria-pressed', String(subFollow));
  }

  function renderStatus(message: string, downloadHref?: string): void {
    if (!listEl) return;
    listEl.textContent = '';
    const box = document.createElement('div');
    if (downloadHref) {
      box.className =
        'flex min-h-[140px] flex-col items-center justify-center gap-2 px-4 text-center text-xs leading-relaxed text-muted';
      const msg = document.createElement('p');
      msg.textContent = message;
      box.appendChild(msg);
      const dl = document.createElement('a');
      dl.href = downloadHref;
      dl.download = '';
      dl.target = '_blank';
      dl.rel = 'noopener';
      dl.className =
        'inline-flex h-8 items-center justify-center rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:border-accent hover:text-accent';
      dl.textContent = '下载 SRT 字幕';
      box.appendChild(dl);
    } else {
      box.className = 'flex min-h-[120px] items-center justify-center px-3 text-center text-xs text-muted';
      box.textContent = message;
    }
    listEl.appendChild(box);
  }

  function scrollCueToView(index: number): void {
    const el = cueNodes[index];
    if (!el || !listEl || listEl.clientHeight === 0) return;
    const target = el.offsetTop - listEl.clientHeight / 3 + el.offsetHeight / 3;
    autoScrollUntil = Date.now() + 650;
    listEl.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }

  function applyCueHighlight(nextIdx: number, allowScroll = true): void {
    if (nextIdx === currentCueIdx) return;
    if (currentCueIdx >= 0 && cueNodes[currentCueIdx]) {
      const prev = cueNodes[currentCueIdx];
      prev.classList.remove('bg-accent-soft', 'text-accent', 'font-semibold');
      prev.classList.add('hover:bg-surface-subtle');
      prev.querySelector('.sub-time')?.classList.remove('font-bold', 'text-accent');
    }
    currentCueIdx = nextIdx;
    if (nextIdx >= 0 && cueNodes[nextIdx]) {
      const cur = cueNodes[nextIdx];
      cur.classList.add('bg-accent-soft', 'text-accent', 'font-semibold');
      cur.classList.remove('hover:bg-surface-subtle');
      cur.querySelector('.sub-time')?.classList.add('font-bold', 'text-accent');
      if (allowScroll && subFollow && !isUserScrolling) {
        scrollCueToView(nextIdx);
      }
    }
  }

  function syncTime(time: number): void {
    if (!cues.length) return;
    applyCueHighlight(findCueIndex(cues, time), true);
  }

  function renderSubtitles(): void {
    if (!listEl) return;
    cueNodes = [];
    currentCueIdx = -1;
    if (!cues.length) {
      renderStatus('字幕内容为空');
      return;
    }
    listEl.textContent = '';
    const wrap = document.createElement('div');
    wrap.className = 'grid gap-0.5';
    const frag = document.createDocumentFragment();

    cues.forEach((cue) => {
      const row = document.createElement('div');
      row.className =
        'flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-[0.9rem] leading-relaxed text-text transition-colors select-none hover:bg-surface-subtle';
      row.title = '点击跳转到此处播放';

      const timeEl = document.createElement('span');
      timeEl.className =
        'sub-time mt-0.5 shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] leading-tight text-muted tabular-nums';
      timeEl.textContent = formatSrtTime(cue.startTime);
      timeEl.hidden = !subShowTimeline;
      row.appendChild(timeEl);

      const textEl = document.createElement('span');
      textEl.className = 'min-w-0 flex-1 whitespace-pre-line';
      textEl.textContent = cue.text;
      row.appendChild(textEl);

      row.addEventListener('click', () => {
        if (isLocked()) return;
        const m = getActiveMedia();
        m.currentTime = cue.start;
        syncTime(cue.start);
        m.play().catch(() => {});
      });
      row.addEventListener('dblclick', (e) => e.stopPropagation());

      cueNodes.push(row);
      frag.appendChild(row);
    });

    wrap.appendChild(frag);
    listEl.appendChild(wrap);
    syncTime(getActiveMedia().currentTime);
  }

  async function load(): Promise<void> {
    if (!subtitleUrl || !listEl || subLoaded || subLoading || isLocked()) return;
    const requestedUrl = subtitleUrl;
    subLoading = true;
    try {
      const text = await fetchSrtText(requestedUrl);
      if (requestedUrl !== subtitleUrl) return;
      cues = parseSRT(text);
      subLoaded = true;
      renderSubtitles();
    } catch {
      if (requestedUrl !== subtitleUrl) return;
      renderStatus('字幕加载失败（可能是网络波动或当前域名未开启跨域访问）。', requestedUrl);
    } finally {
      subLoading = false;
    }
  }

  function reset(nextUrl: string): void {
    subtitleUrl = nextUrl;
    if (downloadLink) {
      downloadLink.hidden = !nextUrl;
      if (nextUrl) downloadLink.href = toDownloadUrl(nextUrl);
    }
    if (!listEl) return;
    subLoaded = false;
    subLoading = false;
    cues = [];
    cueNodes = [];
    currentCueIdx = -1;
    if (nextUrl) {
      renderStatus('正在加载字幕上下文...');
      void load();
    } else {
      renderStatus('本集暂无字幕');
    }
  }

  if (listEl) {
    syncButtons();
    timelineBtn?.addEventListener('click', () => {
      subShowTimeline = !subShowTimeline;
      storage.set(STORAGE_KEYS.subTimeline, subShowTimeline ? '1' : '0');
      syncButtons();
      listEl.querySelectorAll<HTMLElement>('.sub-time').forEach((el) => {
        el.hidden = !subShowTimeline;
      });
    });
    followBtn?.addEventListener('click', () => {
      subFollow = !subFollow;
      storage.set(STORAGE_KEYS.subFollow, subFollow ? '1' : '0');
      syncButtons();
      if (subFollow && !isUserScrolling && currentCueIdx >= 0) {
        scrollCueToView(currentCueIdx);
      }
    });

    const pauseAutoFollowTemporarily = () => {
      isUserScrolling = true;
      clearTimeout(userScrollTimer);
      userScrollTimer = window.setTimeout(() => {
        isUserScrolling = false;
        if (subFollow && currentCueIdx >= 0) scrollCueToView(currentCueIdx);
      }, 5000);
    };
    listEl.addEventListener('wheel', pauseAutoFollowTemporarily, { passive: true });
    listEl.addEventListener('touchmove', pauseAutoFollowTemporarily, { passive: true });
    listEl.addEventListener(
      'scroll',
      () => {
        if (Date.now() > autoScrollUntil) pauseAutoFollowTemporarily();
      },
      { passive: true }
    );
    listEl.addEventListener('dblclick', () => {
      if (isLocked()) return;
      const m = getActiveMedia();
      if (m.paused) m.play().catch(() => {});
      else m.pause();
    });
  }

  return { load, prefetch, reset, syncTime };
}
