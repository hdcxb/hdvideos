import { STORAGE_KEYS } from '../../constants/player';
import { storage } from '../player-storage';
import { toDownloadUrl } from '../url';
import type { PlayerFeedback } from './feedback';

export interface AudioSwitchNodes {
  audioCard: HTMLDivElement | null;
  audioEl: HTMLAudioElement | null;
}

export interface MediaModeControllerOptions {
  primaryMedia: HTMLMediaElement;
  baseMediaType: 'video' | 'audio';
  playerShell: HTMLElement | null;
  videoStage: HTMLElement | null;
  errorBar: HTMLElement | null;
  errorText: HTMLElement | null;
  errorDirectLink: HTMLAnchorElement | null;
  mifaGate: HTMLElement | null;
  mifaCheck: HTMLInputElement | null;
  mifaConfirmBtn: HTMLButtonElement | null;
  feedback: PlayerFeedback;
  isLocked: () => boolean;
  getSources: () => { videoSrc: string; switchAudioUrl: string; subtitleUrl: string };
  getSavedRate: () => number;
  applyPlaybackRate: (rate: number) => void;
  restoreProgress: (allowAutoplayFromInit?: boolean) => void;
  loadSubtitles: () => Promise<void>;
  loadMedia: (el: HTMLMediaElement, canonicalUrl: string) => string;
  resolveMediaUrl: (canonicalUrl: string) => string;
  watchAutoPlay: (el: HTMLMediaElement) => void;
  shouldAutoPlay: (el: HTMLMediaElement) => boolean;
  onActiveMediaChanged?: () => void;
  ensureAudioSwitchCard: () => { audioCard: HTMLDivElement; audioEl: HTMLAudioElement } | null;
  getAudioSwitchNodes: () => AudioSwitchNodes;
  getAudioCardTitleEl: () => HTMLElement | null;
}

const qModeBtns = () =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('[data-player-mode-toggle]'));
const qDirectLinks = () =>
  Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-player-direct-link]'));
const qDownloadLinks = () =>
  Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-player-audio-download]'));

export function createMediaModeController(options: MediaModeControllerOptions) {
  const {
    primaryMedia,
    baseMediaType,
    playerShell,
    videoStage,
    errorBar,
    errorText,
    errorDirectLink,
    mifaGate,
    mifaCheck,
    mifaConfirmBtn,
    feedback,
    isLocked,
    getSources,
    getSavedRate,
    applyPlaybackRate,
    restoreProgress,
    loadSubtitles,
    loadMedia,
    resolveMediaUrl,
    watchAutoPlay,
    shouldAutoPlay,
    onActiveMediaChanged,
    ensureAudioSwitchCard,
    getAudioSwitchNodes,
    getAudioCardTitleEl,
  } = options;

  let isAudioMode = baseMediaType === 'audio';

  const getActiveMedia = (): HTMLMediaElement => {
    const { audioEl } = getAudioSwitchNodes();
    return isAudioMode && baseMediaType === 'video' && audioEl ? audioEl : primaryMedia;
  };

  const syncModeUI = (): void => {
    const audioActive = isAudioMode && baseMediaType === 'video';
    qModeBtns().forEach((btn) => btn.setAttribute('aria-pressed', String(audioActive)));
    if (errorText) {
      errorText.textContent = `${isAudioMode ? '音频' : '视频'}加载失败，可能是网络波动或直链暂时不可达。`;
    }
    const { videoSrc, switchAudioUrl } = getSources();
    const activeSrc = audioActive ? switchAudioUrl : videoSrc;
    const resolvedSrc = activeSrc ? resolveMediaUrl(activeSrc) : '';
    if (resolvedSrc && !isLocked()) {
      qDirectLinks().forEach((link) => {
        link.href = resolvedSrc;
        link.dataset.href = resolvedSrc;
      });
      if (errorDirectLink) errorDirectLink.href = resolvedSrc;
    }
    if (baseMediaType === 'audio' && resolvedSrc && !isLocked()) {
      const dlHref = toDownloadUrl(resolvedSrc);
      qDownloadLinks().forEach((link) => {
        link.href = dlHref;
        link.dataset.href = dlHref;
      });
    }
  };

  const applyMediaModeView = (toAudio: boolean): void => {
    isAudioMode = toAudio;
    const { videoSrc, switchAudioUrl } = getSources();
    const { audioCard, audioEl } = getAudioSwitchNodes();
    if (playerShell) playerShell.dataset.shellMode = toAudio ? 'audio' : 'video';

    if (toAudio && baseMediaType === 'video' && audioEl) {
      primaryMedia.hidden = true;
      if (videoStage) videoStage.hidden = true;
      if (audioCard) audioCard.hidden = false;
      if (!audioEl.getAttribute('src') && switchAudioUrl) {
        loadMedia(audioEl, switchAudioUrl);
      }
      onActiveMediaChanged?.();
      return;
    }

    if (baseMediaType === 'audio') {
      if (audioCard) audioCard.hidden = false;
    } else {
      primaryMedia.hidden = false;
      if (videoStage) videoStage.hidden = false;
      if (audioCard) audioCard.hidden = true;
    }
    if (!primaryMedia.getAttribute('src') && videoSrc) {
      loadMedia(primaryMedia, videoSrc);
    }
    onActiveMediaChanged?.();
  };

  const switchMode = (toAudio: boolean): void => {
    const { switchAudioUrl } = getSources();
    if (baseMediaType !== 'video' || toAudio === isAudioMode) return;
    if (toAudio && (!switchAudioUrl || !ensureAudioSwitchCard())) return;
    const { audioCard, audioEl } = getAudioSwitchNodes();
    if (!audioEl || !audioCard) return;

    const prev = getActiveMedia();
    const savedTime = Number.isFinite(prev.currentTime) ? prev.currentTime : 0;
    const wasPlaying = !prev.paused && !prev.ended;
    const { muted, volume } = prev;
    prev.pause();
    if (errorBar) errorBar.hidden = true;
    storage.set(STORAGE_KEYS.preferAudio, toAudio ? '1' : '0');
    applyMediaModeView(toAudio);

    const next = getActiveMedia();
    next.muted = muted;
    next.volume = volume;
    applyPlaybackRate(getSavedRate());
    if (wasPlaying) watchAutoPlay(next);
    const syncState = () => {
      if (savedTime > 0) {
        const dur = Number.isFinite(next.duration) && next.duration > 0 ? next.duration : savedTime;
        next.currentTime = Math.min(savedTime, dur);
      }
      if (wasPlaying && shouldAutoPlay(next)) next.play().catch(() => {});
    };
    if (next.readyState >= 1) syncState();
    else next.addEventListener('loadedmetadata', syncState, { once: true });

    syncModeUI();
    feedback.showHud(toAudio ? '已切换为纯音频模式' : '已切换为视频模式');
  };

  const setEpisodeSources = (videoSrc: string, audioUrl: string, title: string): void => {
    const titleEl = getAudioCardTitleEl();
    if (titleEl) titleEl.textContent = title;

    if (baseMediaType === 'audio') {
      const resolved = loadMedia(primaryMedia, videoSrc);
      const dlHref = toDownloadUrl(resolved);
      qDownloadLinks().forEach((link) => {
        link.href = dlHref;
        link.dataset.href = dlHref;
        link.download = `${title}.mp3`;
      });
      return;
    }

    const { audioCard, audioEl } = getAudioSwitchNodes();
    if (isAudioMode) {
      if (audioUrl && audioEl && audioCard) {
        primaryMedia.removeAttribute('src');
        audioEl.dataset.src = audioUrl;
        loadMedia(audioEl, audioUrl);
      } else {
        isAudioMode = false;
        storage.set(STORAGE_KEYS.preferAudio, '0');
        if (audioCard) audioCard.hidden = true;
        if (audioEl) {
          audioEl.pause();
          audioEl.removeAttribute('src');
        }
        primaryMedia.hidden = false;
        if (videoStage) videoStage.hidden = false;
        if (playerShell) playerShell.dataset.shellMode = 'video';
        loadMedia(primaryMedia, videoSrc);
      }
    } else {
      loadMedia(primaryMedia, videoSrc);
      if (audioEl) {
        audioEl.removeAttribute('src');
        audioEl.dataset.src = audioUrl;
      }
    }
    qModeBtns().forEach((btn) => {
      btn.hidden = !audioUrl;
    });
  };

  const initializeActiveMedia = (autoPlayAfterUnlock = false): void => {
    const { switchAudioUrl, subtitleUrl } = getSources();
    const wantPreferAudio =
      baseMediaType === 'video' &&
      Boolean(switchAudioUrl) &&
      storage.get(STORAGE_KEYS.preferAudio) === '1' &&
      Boolean(ensureAudioSwitchCard());

    applyMediaModeView(wantPreferAudio || baseMediaType === 'audio');
    if (switchAudioUrl) qModeBtns().forEach((btn) => (btn.hidden = false));
    qDownloadLinks().forEach((link) => {
      link.hidden = false;
      if (link.dataset.href) link.href = link.dataset.href;
    });
    qDirectLinks().forEach((link) => (link.hidden = false));
    syncModeUI();

    const m = getActiveMedia();
    if (autoPlayAfterUnlock) watchAutoPlay(m);
    const afterReady = () => {
      restoreProgress(true);
      if (autoPlayAfterUnlock && shouldAutoPlay(m)) m.play().catch(() => {});
    };
    if (m.readyState >= 1) afterReady();
    else m.addEventListener('loadedmetadata', afterReady, { once: true });
    if (subtitleUrl) void loadSubtitles();
  };

  const bindModeToggle = (container: HTMLElement): void => {
    container.querySelectorAll<HTMLButtonElement>('[data-player-mode-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isLocked()) switchMode(!isAudioMode);
      });
    });
  };

  const bindMifaGate = (onUnlocked: () => void): void => {
    if (!mifaCheck || !mifaConfirmBtn) return;
    const syncMifaBtn = () => {
      if (mifaConfirmBtn && mifaCheck) mifaConfirmBtn.disabled = !mifaCheck.checked;
    };
    syncMifaBtn();
    window.addEventListener('pageshow', syncMifaBtn);
    mifaCheck.addEventListener('change', syncMifaBtn);
    mifaConfirmBtn.addEventListener('click', () => {
      if (!mifaCheck?.checked) return;
      onUnlocked();
      if (mifaGate) mifaGate.hidden = true;
      initializeActiveMedia(true);
    });
  };

  return {
    getActiveMedia,
    isAudioMode: () => isAudioMode,
    syncModeUI,
    setEpisodeSources,
    initializeActiveMedia,
    bindModeToggle,
    bindMifaGate,
  };
}
