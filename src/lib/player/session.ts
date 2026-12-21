import { PLAYBACK_SPEEDS, STORAGE_KEYS } from '../../constants/player';
import {
  clearPos,
  formatClockTime,
  getSavedPos,
  parseTimeRange,
  removeFromRecent,
  savePos,
  storage,
  upsertRecent,
} from '../player-storage';
import type { PlayerFeedback } from './feedback';

export interface EpisodeIdentity {
  vid: string;
  title: string;
}

export interface PlayerSessionOptions {
  baseMediaType: 'video' | 'audio';
  isMifa: boolean;
  catLabel: string;
  seriesLabel: string;
  layout: HTMLElement | null;
  feedback: PlayerFeedback;
  getEpisode: () => EpisodeIdentity;
  getActiveMedia: () => HTMLMediaElement;
  isLocked: () => boolean;
}

export function createPlayerSession(options: PlayerSessionOptions) {
  const {
    baseMediaType,
    isMifa,
    catLabel,
    seriesLabel,
    layout,
    feedback,
    getEpisode,
    getActiveMedia,
    isLocked,
  } = options;

  const mediaElements: HTMLMediaElement[] = [];

  const url = new URL(location.href);
  const wantAutoplay = url.searchParams.get('autoplay') === '1';
  if (wantAutoplay) {
    url.searchParams.delete('autoplay');
    history.replaceState(null, '', url);
  }
  const { start: clipStart, end: clipEnd } = parseTimeRange(url);
  let hasClipParam = clipStart !== null || clipEnd !== null;
  let clipEndActive = clipEnd !== null;
  let pendingClipSeek = clipStart !== null;
  let restored = false;

  const getSavedRate = (): number => {
    const r = Number(storage.get(STORAGE_KEYS.rate) || '1');
    return (PLAYBACK_SPEEDS as readonly number[]).includes(r) ? r : 1;
  };

  const applyPlaybackRate = (rate: number): void => {
    mediaElements.forEach((el) => {
      el.defaultPlaybackRate = rate;
      el.playbackRate = rate;
    });
  };

  const registerMediaElement = (el: HTMLMediaElement): void => {
    if (!mediaElements.includes(el)) {
      mediaElements.push(el);
    }
    const rate = getSavedRate();
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
  };

  const selectRate = (rate: number): void => {
    applyPlaybackRate(rate);
    storage.set(STORAGE_KEYS.rate, String(rate));
    feedback.showHud(`${rate}×`);
  };

  const stepRate = (delta: number): void => {
    const idx = Math.max(0, (PLAYBACK_SPEEDS as readonly number[]).indexOf(getSavedRate()));
    const nextIdx = Math.min(PLAYBACK_SPEEDS.length - 1, Math.max(0, idx + delta));
    selectRate(PLAYBACK_SPEEDS[nextIdx]);
  };

  const setTheater = (enabled: boolean, notify = false): void => {
    if (!layout || baseMediaType !== 'video') return;
    if (enabled) layout.dataset.theater = '1';
    else delete layout.dataset.theater;
    document.querySelectorAll<HTMLButtonElement>('[data-player-theater]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(enabled));
    });
    document.querySelectorAll<HTMLElement>('[data-player-theater-label]').forEach((label) => {
      label.textContent = enabled ? '开' : '关';
    });
    storage.set(STORAGE_KEYS.theater, enabled ? '1' : '0');
    if (notify) feedback.showHud(enabled ? '影院模式' : '默认视图');
  };

  if (baseMediaType === 'video' && storage.get(STORAGE_KEYS.theater) === '1') {
    setTheater(true, false);
  }

  const bindControlsContainer = (container: HTMLElement): void => {
    const savedTheater = baseMediaType === 'video' && storage.get(STORAGE_KEYS.theater) === '1';
    container.querySelectorAll<HTMLButtonElement>('[data-player-theater]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(savedTheater));
      btn.addEventListener('click', () => {
        setTheater(layout?.dataset.theater !== '1', true);
      });
    });
    container.querySelectorAll<HTMLElement>('[data-player-theater-label]').forEach((label) => {
      label.textContent = savedTheater ? '开' : '关';
    });

    const savedAutoNext = storage.get(STORAGE_KEYS.autoNext) === '1';
    container.querySelectorAll<HTMLInputElement>('[data-player-autonext]').forEach((el) => {
      el.checked = savedAutoNext;
      el.addEventListener('change', () => {
        const next = el.checked;
        storage.set(STORAGE_KEYS.autoNext, next ? '1' : '0');
        document.querySelectorAll<HTMLInputElement>('[data-player-autonext]').forEach((other) => {
          other.checked = next;
        });
      });
    });
  };

  const saveProgress = (force = false): void => {
    const { vid, title } = getEpisode();
    if (isLocked() || !vid) return;
    const m = getActiveMedia();
    const duration = Number.isFinite(m.duration) && m.duration > 0 ? m.duration : 0;
    const current = m.currentTime;
    if (duration && current >= duration * 0.95) {
      clearPos(vid);
      removeFromRecent(vid);
      return;
    }
    if (current > 10 || (force && current > 5)) {
      const pos = Math.floor(current);
      savePos(vid, pos);
      upsertRecent({
        id: vid,
        title,
        catLabel,
        seriesLabel,
        mediaType: baseMediaType,
        pos,
        duration: Math.floor(duration),
        updatedAt: Date.now(),
      });
    }
  };

  const restoreProgress = (allowAutoplayFromInit = true): void => {
    if (restored || isLocked()) return;
    restored = true;
    const m = getActiveMedia();
    applyPlaybackRate(getSavedRate());
    const duration = Number.isFinite(m.duration) && m.duration > 0 ? m.duration : 0;
    if (hasClipParam) {
      const targetStart = clipStart !== null ? Math.min(clipStart, duration || clipStart) : 0;
      m.currentTime = targetStart;
      pendingClipSeek = false;
      if (clipStart !== null && clipEnd !== null) {
        feedback.showResumeToast(
          `已定位 ${formatClockTime(targetStart)} - ${formatClockTime(clipEnd)}`
        );
      } else if (clipStart !== null) {
        feedback.showResumeToast(`已定位至 ${formatClockTime(targetStart)}`);
      } else if (clipEnd !== null) {
        feedback.showResumeToast(`播至 ${formatClockTime(clipEnd)} 自动暂停`);
      }
    } else {
      const saved = getSavedPos(getEpisode().vid);
      if (saved > 5 && (!duration || saved < duration * 0.95)) {
        m.currentTime = saved;
        feedback.showResumeToast(`已续播至 ${formatClockTime(saved)}`);
      }
    }
    if (allowAutoplayFromInit && wantAutoplay && !isMifa) {
      m.play().catch(() => {});
    }
  };

  const resetForEpisode = (): void => {
    restored = false;
    hasClipParam = false;
    clipEndActive = false;
    pendingClipSeek = false;
  };

  const clearClip = (): void => {
    clipEndActive = false;
    pendingClipSeek = false;
  };

  const onPlay = (el: HTMLMediaElement): void => {
    applyPlaybackRate(getSavedRate());
    if (pendingClipSeek && clipStart !== null && el.readyState >= 1) {
      const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
      el.currentTime = Math.min(clipStart, duration || clipStart);
      pendingClipSeek = false;
    }
  };

  const onSeeking = (el: HTMLMediaElement): void => {
    if (restored && clipEndActive && clipEnd !== null && el.currentTime > clipEnd + 0.5) {
      clipEndActive = false;
    }
  };

  const onTimeUpdateClip = (el: HTMLMediaElement): void => {
    if (clipEndActive && clipEnd !== null && !el.paused && el.currentTime >= clipEnd) {
      clipEndActive = false;
      el.pause();
      if (Math.abs(el.currentTime - clipEnd) < 1.5) el.currentTime = clipEnd;
      feedback.showHud(`已播至 ${formatClockTime(clipEnd)}，点击播放可继续`);
    }
  };

  const restartCurrent = (): void => {
    if (isLocked()) return;
    const { vid } = getEpisode();
    const m = getActiveMedia();
    clearClip();
    m.currentTime = 0;
    clearPos(vid);
    removeFromRecent(vid);
    feedback.hideResumeToast(true);
    m.play().catch(() => {});
  };

  return {
    registerMediaElement,
    bindControlsContainer,
    getSavedRate,
    applyPlaybackRate,
    selectRate,
    stepRate,
    toggleTheater: () => setTheater(layout?.dataset.theater !== '1', true),
    saveProgress,
    restoreProgress,
    resetForEpisode,
    clearClip,
    onPlay,
    onSeeking,
    onTimeUpdateClip,
    restartCurrent,
  };
}
