import { STORAGE_KEYS } from '../../constants/player';
import { storage } from '../player-storage';
import { normalizeBase } from '../url';
import { renderCourseQaBox } from './episode-list-ui';
import {
  bindSidePanelUI,
  createEpisodeSwitcher,
  syncNavLinkState,
  toggleFullscreen,
} from './episode-switcher';
import { createPlayerFeedback } from './feedback';
import { createMediaModeController } from './media-mode';
import { createPlayerMountManager } from './mount';
import { createPlayerSession } from './session';
import { bindPlayerShortcuts } from './shortcuts';
import { createMediaSourceManager } from './source-manager';
import { createSubtitleController } from './subtitles';

export interface PlayerConfig {
  id: string;
  title: string;
  siteTitle: string;
  mediaType: 'video' | 'audio';
  catLabel: string;
  seriesLabel: string;
  seriesIsRoot: boolean;
  seriesJsonUrl: string;
  mediaUrl: string;
  audioUrl: string;
  subtitleUrl: string;
  prevId: string;
  nextId: string;
  isMifa: boolean;
}

function parseConfig(): PlayerConfig | null {
  const node = document.getElementById('player-config');
  if (!node?.textContent) return null;
  try {
    return JSON.parse(node.textContent) as PlayerConfig;
  } catch {
    return null;
  }
}

export function initPlayerPage(): void {
  const config = parseConfig();
  const primaryMedia = document.getElementById('player') as HTMLMediaElement | null;
  if (!config || !primaryMedia) return;

  const base = normalizeBase(document.documentElement.dataset.base || '/');
  const epUrl = (id: string) => (id ? `${base}v/${id}` : '');
  const layout = document.getElementById('player-layout');
  const playerShell = document.getElementById('player-shell');
  const videoStage = document.getElementById('video-stage');
  const audioCardSlot = document.getElementById('audio-card-slot');
  const errorBar = document.getElementById('player-error');
  const errorText = document.getElementById('player-error-text');
  const videoTitleEl = document.getElementById('video-title');
  const breadcrumbCurrent = document.querySelector<HTMLElement>('[data-breadcrumb-current]');
  const courseQaSlot = document.getElementById('course-qa-slot');
  const subtitleList = document.getElementById('subtitle-list');

  let vid = config.id;
  let vTitle = config.title;
  let prevId = config.prevId;
  let nextId = config.nextId;
  let videoSrc = config.mediaUrl;
  let switchAudioUrl = config.audioUrl;
  let subtitleUrl = config.subtitleUrl;
  let gateLocked = config.isMifa;
  let prefetchedNextSubFor = '';
  let lastSave = 0;

  const feedback = createPlayerFeedback(document.getElementById('player-hud'), document.getElementById('resume-bar'), document.getElementById('resume-text'));

  let getActiveMediaRef = (): HTMLMediaElement => primaryMedia;
  let isAudioModeRef = (): boolean => config.mediaType === 'audio';
  let syncModeUIRef: () => void = () => {};
  let wireContainerRef: (el: HTMLElement) => void = () => {};
  let prefetchNextFn: (id: string) => void = () => {};
  let navigateFn: (id: string, autoPlay?: boolean, fromGesture?: boolean) => Promise<void> =
    async () => {};

  const session = createPlayerSession({
    baseMediaType: config.mediaType,
    isMifa: config.isMifa,
    catLabel: config.catLabel,
    seriesLabel: config.seriesLabel,
    layout,
    feedback,
    getEpisode: () => ({ vid, title: vTitle }),
    getActiveMedia: () => getActiveMediaRef(),
    isLocked: () => gateLocked,
  });

  const subtitles = createSubtitleController({
    initialUrl: subtitleUrl,
    listEl: subtitleList,
    timelineBtn: document.getElementById('sub-timeline-btn') as HTMLButtonElement | null,
    followBtn: document.getElementById('sub-follow-btn') as HTMLButtonElement | null,
    downloadLink: document.getElementById('subtitle-download-link') as HTMLAnchorElement | null,
    getActiveMedia: () => getActiveMediaRef(),
    isLocked: () => gateLocked,
  });

  const sourceManager = createMediaSourceManager({
    getActiveMedia: () => getActiveMediaRef(),
    getMediaKind: () => (isAudioModeRef() ? 'audio' : 'video'),
    isLocked: () => gateLocked,
    getSavedRate: session.getSavedRate,
    onHud: feedback.showHud,
    onSourceChange: () => syncModeUIRef(),
    onAllSourcesFailed: (label, isManual) => {
      if (errorText) {
        errorText.textContent = isManual
          ? `当前线路（${label}）加载失败，可切换至“自动”或重试。`
          : '全部线路暂不可用，可能是网络波动或直链暂时不可达。';
      }
      if (errorBar) errorBar.hidden = false;
    },
    onRecovered: () => { if (errorBar) errorBar.hidden = true; },
  });

  const attachMediaListeners = (el: HTMLMediaElement) => {
    sourceManager.attachMedia(el);
    el.addEventListener('loadedmetadata', () => {
      if (el === getActiveMediaRef()) session.applyPlaybackRate(session.getSavedRate());
    });
    el.addEventListener('play', () => { if (el === getActiveMediaRef()) session.onPlay(el); });
    el.addEventListener('seeking', () => {
      if (el !== getActiveMediaRef()) return;
      session.onSeeking(el);
      subtitles.syncTime(el.currentTime);
    });
    el.addEventListener('timeupdate', () => {
      if (el !== getActiveMediaRef()) return;
      subtitles.syncTime(el.currentTime);
      session.onTimeUpdateClip(el);
      if (nextId && prefetchedNextSubFor !== nextId && Number.isFinite(el.duration) && el.duration > 30 && el.duration - el.currentTime <= 20) {
        prefetchedNextSubFor = nextId;
        prefetchNextFn(nextId);
      }
      const now = Date.now();
      if (now - lastSave < 3000) return;
      lastSave = now;
      session.saveProgress(false);
    });
    el.addEventListener('pause', () => { if (el === getActiveMediaRef()) session.saveProgress(true); });
    el.addEventListener('ended', () => {
      if (el !== getActiveMediaRef()) return;
      session.saveProgress(true);
      if (storage.get(STORAGE_KEYS.autoNext) === '1' && nextId) void navigateFn(nextId, true, false);
    });
  };

  const mount = createPlayerMountManager({
    primaryMedia,
    mediaType: config.mediaType,
    playerShell,
    videoStage,
    audioCardSlot,
    catLabel: config.catLabel,
    seriesLabel: config.seriesLabel,
    seriesIsRoot: config.seriesIsRoot,
    isMifa: config.isMifa,
    isLocked: () => gateLocked,
    isAudioMode: () => isAudioModeRef(),
    getEpisodeInfo: () => ({
      title: vTitle,
      prevHref: epUrl(prevId) || undefined,
      nextHref: epUrl(nextId) || undefined,
      videoSrc,
      switchAudioUrl,
    }),
    onRateSelect: session.selectRate,
    onHud: feedback.showHud,
    onToggleFullscreen: () => toggleFullscreen(playerShell, primaryMedia),
    onRegisterMedia: session.registerMediaElement,
    onAttachListeners: attachMediaListeners,
    onWireContainer: (el) => wireContainerRef(el),
  });

  const mediaMode = createMediaModeController({
    primaryMedia,
    baseMediaType: config.mediaType,
    playerShell,
    videoStage,
    errorBar,
    errorText,
    errorDirectLink: document.getElementById('error-direct-link') as HTMLAnchorElement | null,
    mifaGate: document.getElementById('mifa-gate'),
    mifaCheck: document.getElementById('mifa-confirm-check') as HTMLInputElement | null,
    mifaConfirmBtn: document.getElementById('mifa-confirm-btn') as HTMLButtonElement | null,
    feedback,
    isLocked: () => gateLocked,
    getSources: () => ({ videoSrc, switchAudioUrl, subtitleUrl }),
    getSavedRate: session.getSavedRate,
    applyPlaybackRate: session.applyPlaybackRate,
    restoreProgress: session.restoreProgress,
    loadSubtitles: subtitles.load,
    loadMedia: sourceManager.load,
    resolveMediaUrl: sourceManager.resolveUrl,
    watchAutoPlay: sourceManager.watchAutoPlay,
    shouldAutoPlay: sourceManager.shouldAutoPlay,
    onActiveMediaChanged: sourceManager.syncActiveMedia,
    ensureAudioSwitchCard: mount.ensureAudioSwitchCard,
    getAudioSwitchNodes: mount.getAudioSwitchNodes,
    getAudioCardTitleEl: mount.getAudioCardTitleEl,
  });
  getActiveMediaRef = mediaMode.getActiveMedia;
  isAudioModeRef = mediaMode.isAudioMode;
  syncModeUIRef = mediaMode.syncModeUI;

  const sidePanel = bindSidePanelUI({
    episodeList: document.getElementById('episode-list'),
    episodeExpandBtn: document.getElementById('episode-expand-btn'),
    episodeCounters: Array.from(document.querySelectorAll<HTMLElement>('[data-episode-counter]')),
    tabSubtitles: document.getElementById('tab-subtitles') as HTMLButtonElement | null,
    tabEpisodes: document.getElementById('tab-episodes') as HTMLButtonElement | null,
    subtitlePanel: document.getElementById('subtitle-panel'),
    episodePanel: document.getElementById('episode-panel'),
  });

  const switcher = createEpisodeSwitcher({
    base,
    seriesJsonUrl: config.seriesJsonUrl,
    baseMediaType: config.mediaType,
    hasSubtitlePanel: Boolean(subtitleList),
    episodeList: document.getElementById('episode-list'),
    sidePanel,
    getCurrentId: () => vid,
    getPrevId: () => prevId,
    getNextId: () => nextId,
    getActiveMedia: mediaMode.getActiveMedia,
    isLocked: () => gateLocked,
    onPrefetchSrt: subtitles.prefetch,
    onApplyEpisode: (ep, autoPlay, fromGesture) => {
      session.saveProgress(true);
      vid = ep.id;
      vTitle = ep.title;
      videoSrc = ep.mediaUrl;
      switchAudioUrl = ep.audioUrl;
      subtitleUrl = ep.subtitleUrl;
      prevId = ep.prevId;
      nextId = ep.nextId;
      prefetchedNextSubFor = '';
      session.resetForEpisode();
      if (errorBar) errorBar.hidden = true;
      feedback.hideResumeToast(true);

      mediaMode.setEpisodeSources(ep.mediaUrl, ep.audioUrl, ep.title);
      const active = mediaMode.getActiveMedia();
      if (autoPlay) sourceManager.watchAutoPlay(active);
      const afterReady = () => {
        session.restoreProgress(false);
        if (autoPlay && sourceManager.shouldAutoPlay(active)) active.play().catch(() => {});
      };
      if (active.readyState >= 1) afterReady();
      else active.addEventListener('loadedmetadata', afterReady, { once: true });
      if (fromGesture && autoPlay) active.play().catch(() => {});

      document.title = `${ep.title} · ${config.siteTitle}`;
      if (videoTitleEl) videoTitleEl.textContent = ep.title;
      if (breadcrumbCurrent) breadcrumbCurrent.textContent = ep.title;
      if (courseQaSlot) renderCourseQaBox(courseQaSlot, ep.qa, base);
      document.querySelectorAll<HTMLAnchorElement>('a[data-player-nav]').forEach((link) => {
        syncNavLinkState(link, link.dataset.playerNav === 'prev' ? epUrl(prevId) : epUrl(nextId));
      });
      mediaMode.syncModeUI();
      sidePanel.syncHighlight(ep.series, ep.id, ep.idx, ep.series.items.length);
      subtitles.reset(ep.subtitleUrl);
      feedback.showHud(ep.title);
    },
  });

  prefetchNextFn = switcher.prefetchSrtForEpisode;
  navigateFn = switcher.navigateEpisode;
  wireContainerRef = (container) => {
    session.bindControlsContainer(container);
    sourceManager.bindControlsContainer(container);
    mediaMode.bindModeToggle(container);
    switcher.bindNavLinks(container);
    container.querySelectorAll<HTMLButtonElement>('[data-player-shortcuts]').forEach((btn) => {
      btn.addEventListener('click', mount.openShortcuts);
    });
  };

  mount.mountPrimaryControls();
  window.addEventListener('pagehide', () => session.saveProgress(true));
  document.getElementById('restart-btn')?.addEventListener('click', session.restartCurrent);
  document.getElementById('retry-video-btn')?.addEventListener('click', () => {
    if (gateLocked) return;
    if (errorBar) errorBar.hidden = true;
    sourceManager.retry();
  });

  if (!config.isMifa) mediaMode.initializeActiveMedia(false);
  else mediaMode.bindMifaGate(() => (gateLocked = false));

  bindPlayerShortcuts({
    baseMediaType: config.mediaType,
    openShortcuts: mount.openShortcuts,
    closeShortcuts: mount.closeShortcuts,
    isShortcutDialogOpen: mount.isShortcutDialogOpen,
    getControlsRoots: mount.getControlsRoots,
    isLocked: () => gateLocked,
    isAudioMode: mediaMode.isAudioMode,
    getActiveMedia: mediaMode.getActiveMedia,
    getPrevId: () => prevId,
    getNextId: () => nextId,
    navigateEpisode: switcher.navigateEpisode,
    stepRate: session.stepRate,
    toggleFullscreen: () => toggleFullscreen(playerShell, primaryMedia),
    toggleTheater: session.toggleTheater,
    showHud: feedback.showHud,
  });
}
