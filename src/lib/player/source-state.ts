import {
  getSourceLabel,
  markSourceFailed,
  probeSourceRange,
  rewriteMediaUrl,
  type MediaSourceId,
  type SourceMode,
} from './source-store';

export interface PendingResume {
  time: number;
  shouldPlay: boolean;
  rate: number;
}

export interface ElementSourceState {
  canonicalUrl: string;
  activeSourceId: MediaSourceId;
  attemptedIds: Set<MediaSourceId>;
  switchToken: number;
  markedSuccessToken: number;
  pendingResume: PendingResume | null;
  lastSeekAt: number;
  wantsPlay: boolean;
  ignoreNextPause: boolean;
  metadataGraceUsed: boolean;
  hardFallbackScheduled: boolean;
  stallAnchorTime: number;
  stallAnchorBufEnd: number;
  stallExtended: boolean;
}

export function createElementState(initialSourceId: MediaSourceId): ElementSourceState {
  return {
    canonicalUrl: '',
    activeSourceId: initialSourceId,
    attemptedIds: new Set<MediaSourceId>(),
    switchToken: 0,
    markedSuccessToken: -1,
    pendingResume: null,
    lastSeekAt: 0,
    wantsPlay: false,
    ignoreNextPause: false,
    metadataGraceUsed: false,
    hardFallbackScheduled: false,
    stallAnchorTime: 0,
    stallAnchorBufEnd: 0,
    stallExtended: false,
  };
}

export function resetAttemptFlags(state: ElementSourceState): void {
  state.metadataGraceUsed = false;
  state.hardFallbackScheduled = false;
  state.stallExtended = false;
}

export function syncSourceUI(mode: SourceMode, activeSourceId: MediaSourceId): void {
  const activeLabel = getSourceLabel(activeSourceId);
  const displayLabel = mode === 'auto' ? `自动 · ${activeLabel}` : activeLabel;
  document.querySelectorAll<HTMLElement>('[data-player-source-label]').forEach((el) => {
    el.textContent = displayLabel;
  });
  document.querySelectorAll<HTMLButtonElement>('[data-player-source-option]').forEach((btn) => {
    btn.setAttribute('aria-checked', String(btn.dataset.playerSourceOption === mode));
  });
}

export function assignAndLoad(
  el: HTMLMediaElement,
  state: ElementSourceState,
  url: string
): void {
  const wasPlaying = !el.paused && !el.ended;
  const token = state.switchToken;
  state.ignoreNextPause = wasPlaying;
  el.src = url;
  el.load();
  if (wasPlaying) {
    window.setTimeout(() => {
      if (state.switchToken === token) state.ignoreNextPause = false;
    }, 0);
  }
}

export function applyResumeOnReady(
  el: HTMLMediaElement,
  state: ElementSourceState,
  token: number,
  resume: PendingResume,
  isActive: () => boolean
): void {
  el.addEventListener(
    'loadedmetadata',
    () => {
      if (token !== state.switchToken || !isActive()) return;
      el.defaultPlaybackRate = resume.rate;
      el.playbackRate = resume.rate;
      if (resume.time > 0.5) {
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : resume.time;
        el.currentTime = Math.min(resume.time, dur);
      }
      if (state.wantsPlay) el.play().catch(() => {});
    },
    { once: true }
  );
}

export async function probeBackupCandidates(
  candidates: MediaSourceId[],
  canonicalUrl: string,
  state: ElementSourceState,
  timeoutMs: number,
  signal: AbortSignal,
  isStillValid: () => boolean
): Promise<{ kind: 'ok'; id: MediaSourceId } | { kind: 'opaque'; id: MediaSourceId } | { kind: 'none' } | { kind: 'aborted' }> {
  let opaqueCandidateId: MediaSourceId | null = null;
  for (const nextId of candidates) {
    if (signal.aborted || !isStillValid()) return { kind: 'aborted' };
    const res = await probeSourceRange(rewriteMediaUrl(canonicalUrl, nextId), timeoutMs, signal);
    if (signal.aborted || !isStillValid()) return { kind: 'aborted' };
    if (res === 'ok') return { kind: 'ok', id: nextId };
    if (res === 'fail') {
      markSourceFailed(nextId);
      state.attemptedIds.add(nextId);
    } else if (!opaqueCandidateId) {
      opaqueCandidateId = nextId;
    }
  }
  return opaqueCandidateId ? { kind: 'opaque', id: opaqueCandidateId } : { kind: 'none' };
}
