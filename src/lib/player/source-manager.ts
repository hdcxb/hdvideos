import {
  clearSourceFailures, getAutoSourceOrder, getForwardBufferEnd, getSourceLabel,
  getSourceMode, getStartupTimeoutMs, isSourceMode, markSourceFailed,
  markSourceSuccess, rewriteMediaUrl, setSourceMode,
  type MediaKind, type MediaSourceId, type SourceMode,
} from './source-store';
import {
  applyResumeOnReady, assignAndLoad, createElementState, probeBackupCandidates,
  resetAttemptFlags, syncSourceUI, type ElementSourceState, type PendingResume,
} from './source-state';

export type { MediaKind, MediaSourceId, SourceMode };

const METADATA_GRACE_MS = 4500;
const HARD_FALLBACK_EXTRA_MS = 5000;
const STALL_TIMEOUT_MS = 7000;
const SEEK_GRACE_MS = 6000;
const PROBE_TIMEOUT_MS = 4000;
type TimerKind = 'startup' | 'stall' | 'opaque';

export interface MediaSourceManagerOptions {
  getActiveMedia: () => HTMLMediaElement;
  getMediaKind: () => MediaKind;
  isLocked: () => boolean;
  getSavedRate: () => number;
  onHud: (text: string) => void;
  onSourceChange: (resolvedUrl: string, sourceId: MediaSourceId) => void;
  onAllSourcesFailed: (sourceLabel: string, isManual: boolean) => void;
  onRecovered: () => void;
}

export function createMediaSourceManager(options: MediaSourceManagerOptions) {
  const { getActiveMedia, getMediaKind, isLocked, getSavedRate, onHud, onSourceChange, onAllSourcesFailed, onRecovered } = options;

  let mode: SourceMode = getSourceMode();
  let probeController: AbortController | null = null;
  let opaqueOwner: ElementSourceState | null = null;
  const states = new WeakMap<HTMLMediaElement, ElementSourceState>();
  const timers: Partial<Record<TimerKind, number>> = {};

  const getDefaultSourceId = () => (mode === 'auto' ? getAutoSourceOrder(getMediaKind())[0] : mode);
  const getState = (el: HTMLMediaElement): ElementSourceState => {
    let s = states.get(el);
    if (!s) { s = createElementState(getDefaultSourceId()); states.set(el, s); }
    return s;
  };
  const isActive = (el: HTMLMediaElement) => !isLocked() && el === getActiveMedia();
  const isPlayPending = (el: HTMLMediaElement, s: ElementSourceState) => !el.ended && (!el.paused || s.wantsPlay);
  const getOrder = () => getAutoSourceOrder(getMediaKind());
  const getNextUntried = (s: ElementSourceState) => (mode === 'auto' ? getOrder().find((id) => !s.attemptedIds.has(id)) || null : null);
  const resolveUrl = (url: string) => (url ? rewriteMediaUrl(url, getState(getActiveMedia()).activeSourceId) : url);
  const syncUI = () => syncSourceUI(mode, getState(getActiveMedia()).activeSourceId);

  const clearTimer = (kind: TimerKind) => {
    if (timers[kind] !== undefined) window.clearTimeout(timers[kind]);
    delete timers[kind];
    if (kind === 'opaque' && opaqueOwner) { opaqueOwner.hardFallbackScheduled = false; opaqueOwner = null; }
  };
  const abortProbe = () => { probeController?.abort(); probeController = null; };
  const clearMonitors = () => { clearTimer('startup'); clearTimer('stall'); clearTimer('opaque'); abortProbe(); };

  const recordSuccessOnce = (s: ElementSourceState) => {
    if (s.markedSuccessToken === s.switchToken) return;
    s.markedSuccessToken = s.switchToken;
    markSourceSuccess(s.activeSourceId, getMediaKind());
  };

  const failExhausted = (s: ElementSourceState) => {
    markSourceFailed(s.activeSourceId);
    onAllSourcesFailed(getSourceLabel(s.activeSourceId), mode !== 'auto');
  };

  const syncActiveMedia = (): void => {
    clearMonitors();
    const el = getActiveMedia();
    const s = getState(el);
    if (mode !== 'auto' && s.canonicalUrl && s.activeSourceId !== mode) {
      s.attemptedIds.clear();
      s.pendingResume = null;
      switchToSource(el, mode);
      return;
    }
    syncUI();
    onSourceChange(s.canonicalUrl ? rewriteMediaUrl(s.canonicalUrl, s.activeSourceId) : '', s.activeSourceId);
  };

  const watchAutoPlay = (el: HTMLMediaElement): void => {
    const s = getState(el);
    s.wantsPlay = true;
    if (el.readyState < 2) scheduleStartupCheck(el);
  };

  const scheduleStartupCheck = (el: HTMLMediaElement, delayMs = getStartupTimeoutMs()): void => {
    const s = getState(el);
    if (timers.startup !== undefined || el.readyState >= 2) return;
    const token = s.switchToken;
    timers.startup = window.setTimeout(() => {
      delete timers.startup;
      if (token !== s.switchToken || !isActive(el) || el.readyState >= 2 || !isPlayPending(el, s)) return;
      if (el.readyState === 1 && !s.metadataGraceUsed) {
        s.metadataGraceUsed = true;
        scheduleStartupCheck(el, METADATA_GRACE_MS);
        return;
      }
      if (mode === 'auto' && getNextUntried(s)) {
        void probeAndMaybeSwitch(el, s, token);
        return;
      }
      failExhausted(s);
    }, delayMs);
  };

  const switchToSource = (el: HTMLMediaElement, nextId: MediaSourceId, hudText?: string) => {
    const s = getState(el);
    if (!s.canonicalUrl) return '';
    clearMonitors();
    resetAttemptFlags(s);
    const token = ++s.switchToken;
    const resume: PendingResume = s.pendingResume
      ? { ...s.pendingResume }
      : {
          time: Number.isFinite(el.currentTime) ? el.currentTime : 0,
          shouldPlay: s.wantsPlay || (!el.paused && !el.ended),
          rate: el.playbackRate || getSavedRate(),
        };
    s.pendingResume = resume;
    s.wantsPlay = resume.shouldPlay;
    s.activeSourceId = nextId;
    s.attemptedIds.add(nextId);

    const resolvedUrl = rewriteMediaUrl(s.canonicalUrl, nextId);
    applyResumeOnReady(el, s, token, resume, () => isActive(el));
    assignAndLoad(el, s, resolvedUrl);
    syncUI();
    onSourceChange(resolvedUrl, nextId);
    if (hudText) onHud(hudText);
    if (s.wantsPlay) scheduleStartupCheck(el);
    return resolvedUrl;
  };

  const load = (el: HTMLMediaElement, nextUrl: string, opts?: { resetAttempts?: boolean }) => {
    const s = getState(el);
    clearMonitors();
    resetAttemptFlags(s);
    s.switchToken++;
    s.canonicalUrl = nextUrl;
    if (opts?.resetAttempts !== false) {
      s.attemptedIds.clear();
      s.pendingResume = null;
      s.wantsPlay = false;
      s.ignoreNextPause = false;
    }
    s.activeSourceId = getDefaultSourceId();
    s.attemptedIds.add(s.activeSourceId);
    const resolvedUrl = rewriteMediaUrl(s.canonicalUrl, s.activeSourceId);
    assignAndLoad(el, s, resolvedUrl);
    syncUI();
    onSourceChange(resolvedUrl, s.activeSourceId);
    return resolvedUrl;
  };

  const probeAndMaybeSwitch = async (el: HTMLMediaElement, s: ElementSourceState, token: number): Promise<void> => {
    abortProbe();
    const controller = new AbortController();
    probeController = controller;
    const isStillValid = () =>
      token === s.switchToken && isActive(el) && mode === 'auto' && el.readyState < 2 && isPlayPending(el, s);
    const outcome = await probeBackupCandidates(
      getOrder().filter((id) => !s.attemptedIds.has(id)),
      s.canonicalUrl,
      s,
      PROBE_TIMEOUT_MS,
      controller.signal,
      isStillValid
    );
    if (outcome.kind === 'aborted') return;
    if (outcome.kind === 'ok') {
      markSourceFailed(s.activeSourceId);
      switchToSource(el, outcome.id, `起播较慢，已切换至备用线路 (${getSourceLabel(outcome.id)})`);
      return;
    }
    if (!s.hardFallbackScheduled) {
      s.hardFallbackScheduled = true;
      opaqueOwner = s;
      timers.opaque = window.setTimeout(() => {
        delete timers.opaque;
        if (opaqueOwner === s) opaqueOwner = null;
        if (!isStillValid()) return;
        if (outcome.kind === 'opaque') {
          markSourceFailed(s.activeSourceId);
          switchToSource(el, outcome.id, `原线路超时，已切换至备用线路 (${getSourceLabel(outcome.id)})`);
          return;
        }
        failExhausted(s);
      }, HARD_FALLBACK_EXTRA_MS);
    }
  };

  const armStallTimer = (el: HTMLMediaElement, s: ElementSourceState, token: number, waitMs: number) => {
    timers.stall = window.setTimeout(() => {
      delete timers.stall;
      if (token !== s.switchToken || !isActive(el) || el.paused || el.ended) return;
      if (Math.abs(el.currentTime - s.stallAnchorTime) >= 0.25) return;
      const bufEnd = getForwardBufferEnd(el);
      if (bufEnd - el.currentTime >= 1) return;
      if (!s.stallExtended && bufEnd > s.stallAnchorBufEnd + 0.25) {
        s.stallExtended = true;
        s.stallAnchorBufEnd = bufEnd;
        armStallTimer(el, s, token, STALL_TIMEOUT_MS);
        return;
      }
      const nextId = getNextUntried(s);
      if (nextId) {
        markSourceFailed(s.activeSourceId);
        switchToSource(el, nextId, `播放卡顿，已切换至备用线路 (${getSourceLabel(nextId)})`);
        return;
      }
      failExhausted(s);
    }, waitMs);
  };

  const scheduleStallCheck = (el: HTMLMediaElement): void => {
    const s = getState(el);
    if (timers.stall !== undefined) return;
    s.stallAnchorTime = el.currentTime;
    s.stallAnchorBufEnd = getForwardBufferEnd(el);
    s.stallExtended = false;
    armStallTimer(el, s, s.switchToken, STALL_TIMEOUT_MS + Math.max(0, SEEK_GRACE_MS - (Date.now() - s.lastSeekAt)));
  };

  const attachMedia = (el: HTMLMediaElement): void => {
    const on = (evt: string, fn: (s: ElementSourceState) => void) =>
      el.addEventListener(evt, () => { if (isActive(el)) fn(getState(el)); });
    const onReady = () => { clearTimer('startup'); clearTimer('opaque'); abortProbe(); onRecovered(); };
    const onWait = () => {
      if (el.paused || el.ended) return;
      if (el.readyState < 2) scheduleStartupCheck(el);
      else scheduleStallCheck(el);
    };
    on('seeking', (s) => { s.lastSeekAt = Date.now(); clearTimer('stall'); });
    on('play', (s) => {
      s.ignoreNextPause = false; s.wantsPlay = true;
      if (s.pendingResume) s.pendingResume.shouldPlay = true;
      if (el.readyState < 2) scheduleStartupCheck(el);
    });
    on('playing', (s) => {
      s.ignoreNextPause = false; s.wantsPlay = true; clearMonitors();
      s.pendingResume = null; recordSuccessOnce(s); onRecovered();
    });
    on('canplay', onReady);
    on('loadeddata', onReady);
    on('timeupdate', (s) => {
      if (timers.stall !== undefined && Math.abs(el.currentTime - s.stallAnchorTime) >= 0.25) clearTimer('stall');
      if (!el.paused && el.currentTime > 0.5) recordSuccessOnce(s);
    });
    on('pause', (s) => {
      if (s.ignoreNextPause) { s.ignoreNextPause = false; return; }
      if (!el.error) { s.wantsPlay = false; if (s.pendingResume) s.pendingResume.shouldPlay = false; }
      clearMonitors();
    });
    on('ended', (s) => { s.ignoreNextPause = false; s.wantsPlay = false; clearMonitors(); });
    on('waiting', onWait);
    on('stalled', onWait);
    on('error', (s) => {
      if (!el.getAttribute('src')) return;
      clearMonitors();
      markSourceFailed(s.activeSourceId);
      const nextId = getNextUntried(s);
      if (nextId) {
        switchToSource(el, nextId, `当前线路异常，已切换至 ${getSourceLabel(nextId)}`);
        return;
      }
      onAllSourcesFailed(getSourceLabel(s.activeSourceId), mode !== 'auto');
    });
  };

  const selectMode = (nextMode: SourceMode): void => {
    mode = nextMode;
    setSourceMode(nextMode);
    clearSourceFailures();
    const el = getActiveMedia();
    const s = getState(el);
    s.attemptedIds.clear();
    const targetId = getDefaultSourceId();
    const label = getSourceLabel(targetId);
    if (!isLocked() && s.canonicalUrl && targetId !== s.activeSourceId) {
      s.pendingResume = null;
      switchToSource(el, targetId, nextMode === 'auto' ? `已切回自动线路 (${label})` : `已切换至 ${label}`);
      return;
    }
    syncUI();
    onHud(nextMode === 'auto' ? `线路：自动 (${label})` : `线路：${label}`);
  };

  const retry = (): void => {
    if (isLocked()) return;
    const el = getActiveMedia();
    const s = getState(el);
    if (!s.canonicalUrl) return;
    clearSourceFailures();
    s.attemptedIds.clear();
    s.pendingResume = {
      time: s.pendingResume ? s.pendingResume.time : Number.isFinite(el.currentTime) ? el.currentTime : 0,
      shouldPlay: true,
      rate: s.pendingResume ? s.pendingResume.rate : el.playbackRate || getSavedRate(),
    };
    s.wantsPlay = true;
    switchToSource(el, getDefaultSourceId());
  };

  const bindControlsContainer = (container: HTMLElement): void => {
    container.querySelectorAll<HTMLButtonElement>('[data-player-source-option]').forEach((btn) => {
      btn.addEventListener('click', () => { if (isSourceMode(btn.dataset.playerSourceOption)) selectMode(btn.dataset.playerSourceOption); });
    });
    syncUI();
  };

  const shouldAutoPlay = (el: HTMLMediaElement) => getState(el).wantsPlay;
  return { load, watchAutoPlay, shouldAutoPlay, attachMedia, bindControlsContainer, syncSourceUI: syncUI, syncActiveMedia, selectMode, retry, resolveUrl };
}
