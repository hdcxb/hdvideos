import { resolveEpisodeUrls, type SeriesPayload } from '../series-data';
import {
  renderEpisodeList,
  updateEpisodeListHighlight,
} from './episode-list-ui';

export interface SidePanelUIOptions {
  episodeList: HTMLElement | null;
  episodeExpandBtn: HTMLElement | null;
  episodeCounters: HTMLElement[];
  tabSubtitles: HTMLButtonElement | null;
  tabEpisodes: HTMLButtonElement | null;
  subtitlePanel: HTMLElement | null;
  episodePanel: HTMLElement | null;
}

export interface SidePanelUI {
  setActiveItem: (el: HTMLElement | null) => void;
  scrollActiveEpisode: () => void;
  syncHighlight: (series: SeriesPayload | null, targetId: string, idx: number, total: number) => void;
}

export function bindSidePanelUI(options: SidePanelUIOptions): SidePanelUI {
  const {
    episodeList,
    episodeExpandBtn,
    episodeCounters,
    tabSubtitles,
    tabEpisodes,
    subtitlePanel,
    episodePanel,
  } = options;
  let activeItem: HTMLElement | null = episodeList?.querySelector<HTMLElement>('a.active') || null;

  function scrollActiveEpisode(): void {
    if (!episodeList || !activeItem) return;
    const listRect = episodeList.getBoundingClientRect();
    if (listRect.height === 0) return;
    const itemRect = activeItem.getBoundingClientRect();
    const targetTop =
      episodeList.scrollTop +
      (itemRect.top - listRect.top) -
      episodeList.clientHeight / 2 +
      itemRect.height / 2;
    episodeList.scrollTop = Math.max(0, targetTop);
  }

  function syncHighlight(
    series: SeriesPayload | null,
    targetId: string,
    idx: number,
    total: number
  ): void {
    if (episodeList) {
      activeItem = updateEpisodeListHighlight(episodeList, series, targetId);
    }
    if (idx >= 0) {
      episodeCounters.forEach((el) => {
        const spaced = (el.textContent || '').includes(' / ');
        el.textContent = spaced ? `${idx + 1} / ${total}` : `${idx + 1}/${total}`;
      });
    }
    scrollActiveEpisode();
  }

  if (episodeList && episodeExpandBtn) {
    let expanded = false;
    episodeExpandBtn.addEventListener('click', () => {
      expanded = !expanded;
      episodeList.classList.toggle('max-h-[340px]', !expanded);
      episodeList.classList.toggle('max-h-none', expanded);
      episodeExpandBtn.textContent = expanded ? '收起' : '展开';
    });
  }

  if (tabSubtitles && tabEpisodes && subtitlePanel && episodePanel) {
    const selectTab = (tab: 'sub' | 'ep') => {
      const showSub = tab === 'sub';
      tabSubtitles.setAttribute('aria-selected', String(showSub));
      tabEpisodes.setAttribute('aria-selected', String(!showSub));
      subtitlePanel.hidden = !showSub;
      episodePanel.hidden = showSub;
      if (!showSub) requestAnimationFrame(scrollActiveEpisode);
    };
    tabSubtitles.addEventListener('click', () => selectTab('sub'));
    tabEpisodes.addEventListener('click', () => selectTab('ep'));
  }

  return {
    setActiveItem: (el) => {
      activeItem = el;
    },
    scrollActiveEpisode,
    syncHighlight,
  };
}

export function toggleFullscreen(
  playerShell: HTMLElement | null,
  primaryMedia: HTMLMediaElement
): void {
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
    return;
  }
  const targetShell = playerShell as
    | (HTMLElement & { requestFullscreen?: () => Promise<void> })
    | null;
  if (targetShell?.requestFullscreen) {
    targetShell.requestFullscreen().catch(() => {});
  } else {
    const webkitVideo = primaryMedia as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    webkitVideo.webkitEnterFullscreen?.();
  }
}

export function syncNavLinkState(link: HTMLAnchorElement, href: string): void {
  if (href) {
    link.href = href;
    link.removeAttribute('aria-disabled');
    link.removeAttribute('tabindex');
  } else {
    link.removeAttribute('href');
    link.setAttribute('aria-disabled', 'true');
    link.setAttribute('tabindex', '-1');
  }
}

export interface EpisodeApplyPayload {
  series: SeriesPayload;
  idx: number;
  id: string;
  title: string;
  mediaUrl: string;
  audioUrl: string;
  subtitleUrl: string;
  prevId: string;
  nextId: string;
  qa: SeriesPayload['items'][number]['qa'] | null;
}

export interface EpisodeSwitcherOptions {
  base: string;
  seriesJsonUrl: string;
  baseMediaType: 'video' | 'audio';
  hasSubtitlePanel: boolean;
  episodeList: HTMLElement | null;
  sidePanel: SidePanelUI;
  getCurrentId: () => string;
  getPrevId: () => string;
  getNextId: () => string;
  getActiveMedia: () => HTMLMediaElement;
  isLocked: () => boolean;
  onPrefetchSrt: (url: string) => void;
  onApplyEpisode: (payload: EpisodeApplyPayload, autoPlay: boolean, fromGesture: boolean) => void;
}

export function createEpisodeSwitcher(options: EpisodeSwitcherOptions) {
  const {
    base,
    seriesJsonUrl,
    baseMediaType,
    hasSubtitlePanel,
    episodeList,
    sidePanel,
    getCurrentId,
    getPrevId,
    getNextId,
    getActiveMedia,
    isLocked,
    onPrefetchSrt,
    onApplyEpisode,
  } = options;

  let isSwitching = false;
  let seriesData: SeriesPayload | null = null;
  const epUrl = (id: string) => (id ? `${base}v/${id}` : '');

  const seriesPromise = fetch(seriesJsonUrl, { credentials: 'same-origin' })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<SeriesPayload>;
    })
    .then((data) => {
      seriesData = data;
      if (episodeList) {
        sidePanel.setActiveItem(renderEpisodeList(episodeList, data, getCurrentId(), base));
        requestAnimationFrame(sidePanel.scrollActiveEpisode);
      }
      return data;
    })
    .catch(() => null);

  function prefetchSrtForEpisode(id: string): void {
    if (isLocked() || !seriesData || !id) return;
    const ep = seriesData.items.find((item) => item.i === id);
    if (!ep || !ep.sp || ep.n) return;
    const { subtitleUrl } = resolveEpisodeUrls(seriesData, ep);
    if (subtitleUrl) onPrefetchSrt(subtitleUrl);
  }

  async function switchEpisodeById(
    targetId: string,
    opts: { pushHistory?: boolean; autoPlay?: boolean; fromGesture?: boolean } = {}
  ): Promise<boolean> {
    const { pushHistory = true, autoPlay = true, fromGesture = false } = opts;
    if (isSwitching || isLocked()) return false;
    isSwitching = true;
    try {
      const data = seriesData || (await seriesPromise);
      if (!data) return false;
      const idx = data.items.findIndex((item) => item.i === targetId);
      if (idx < 0) return false;
      const ep = data.items[idx];
      const expectedType = baseMediaType === 'audio' ? 'a' : 'v';
      if (ep.m !== expectedType || ep.n) return false;

      const urls = resolveEpisodeUrls(data, ep);
      if (!urls.mediaUrl || (!hasSubtitlePanel && urls.subtitleUrl)) return false;

      const prevId = idx > 0 ? data.items[idx - 1].i : '';
      const nextId = idx < data.items.length - 1 ? data.items[idx + 1].i : '';
      onApplyEpisode(
        {
          series: data,
          idx,
          id: ep.i,
          title: ep.t,
          mediaUrl: urls.mediaUrl,
          audioUrl: urls.audioUrl,
          subtitleUrl: urls.subtitleUrl,
          prevId,
          nextId,
          qa: ep.qa ?? null,
        },
        autoPlay,
        fromGesture
      );
      if (pushHistory) history.pushState({ vid: ep.i }, '', epUrl(ep.i));
      return true;
    } catch {
      return false;
    } finally {
      isSwitching = false;
    }
  }

  async function navigateEpisode(
    targetId: string,
    autoPlay = false,
    fromGesture = false
  ): Promise<void> {
    if (!targetId) return;
    if (await switchEpisodeById(targetId, { pushHistory: true, autoPlay, fromGesture })) return;
    const url = epUrl(targetId);
    location.href = autoPlay ? `${url}?autoplay=1` : url;
  }

  function bindNavLinks(container: HTMLElement): void {
    container.querySelectorAll<HTMLAnchorElement>('a[data-player-nav]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const targetId = link.dataset.playerNav === 'prev' ? getPrevId() : getNextId();
        const href = link.getAttribute('href') || '';
        if (!href || !targetId || link.getAttribute('aria-disabled') === 'true') {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        void navigateEpisode(targetId, true, true);
      });
    });
  }

  if (episodeList) {
    episodeList.addEventListener('click', (e) => {
      const me = e as MouseEvent;
      if (me.metaKey || me.ctrlKey || me.shiftKey || me.altKey || me.button !== 0) return;
      const link = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[data-ep-id]');
      if (!link) return;
      const targetId = link.dataset.epId || '';
      if (!targetId) return;
      e.preventDefault();
      if (targetId !== getCurrentId()) void navigateEpisode(targetId, true, true);
    });
    const onHover = (e: Event) => {
      const link = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[data-ep-id]');
      const id = link?.dataset.epId || '';
      if (id && id !== getCurrentId()) prefetchSrtForEpisode(id);
    };
    episodeList.addEventListener('pointerenter', onHover, true);
    episodeList.addEventListener('focusin', onHover, true);
  }

  window.addEventListener('popstate', () => {
    const match = location.pathname.match(/\/v\/([^/?#]+?)(?:\.html)?\/?$/);
    const targetId = match ? match[1] : '';
    if (!targetId || isLocked()) {
      location.reload();
      return;
    }
    const wasPlaying = !getActiveMedia().paused;
    void switchEpisodeById(targetId, { pushHistory: false, autoPlay: wasPlaying }).then((ok) => {
      if (!ok) location.reload();
    });
  });

  return { navigateEpisode, bindNavLinks, prefetchSrtForEpisode, epUrl };
}
