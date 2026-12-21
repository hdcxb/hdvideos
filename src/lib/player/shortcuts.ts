export interface PlayerShortcutsOptions {
  baseMediaType: 'video' | 'audio';
  openShortcuts: () => void;
  closeShortcuts: () => void;
  isShortcutDialogOpen: () => boolean;
  getControlsRoots: () => (HTMLElement | null)[];
  isLocked: () => boolean;
  isAudioMode: () => boolean;
  getActiveMedia: () => HTMLMediaElement;
  getPrevId: () => string;
  getNextId: () => string;
  navigateEpisode: (targetId: string, autoPlay?: boolean, fromGesture?: boolean) => Promise<void>;
  stepRate: (delta: number) => void;
  toggleFullscreen: () => void;
  toggleTheater: () => void;
  showHud: (text: string) => void;
}

const EDITABLE_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];

function isEditableTarget(target: HTMLElement | null): boolean {
  return Boolean(target && (EDITABLE_TAGS.includes(target.tagName) || target.isContentEditable));
}

function togglePlay(media: HTMLMediaElement): void {
  if (media.paused) media.play().catch(() => {});
  else media.pause();
}

export function bindPlayerShortcuts(options: PlayerShortcutsOptions): void {
  const {
    baseMediaType,
    openShortcuts,
    closeShortcuts,
    isShortcutDialogOpen,
    getControlsRoots,
    isLocked,
    isAudioMode,
    getActiveMedia,
    getPrevId,
    getNextId,
    navigateEpisode,
    stepRate,
    toggleFullscreen,
    toggleTheater,
    showHud,
  } = options;

  const seekBy = (m: HTMLMediaElement, delta: number, duration: number) => {
    const next =
      delta < 0
        ? Math.max(0, m.currentTime + delta)
        : Math.min(duration || Infinity, m.currentTime + delta);
    m.currentTime = next;
    showHud(delta < 0 ? `${delta}秒` : `+${delta}秒`);
  };

  const adjustVolume = (m: HTMLMediaElement, delta: number) => {
    if (delta > 0) m.muted = false;
    m.volume = Math.min(1, Math.max(0, Math.round((m.volume + delta) * 100) / 100));
    showHud(`音量 ${Math.round(m.volume * 100)}%`);
  };

  document.addEventListener('keydown', (e) => {
    if (isLocked() || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;

    if (e.key === '?' && !isEditableTarget(target)) {
      e.preventDefault();
      if (isShortcutDialogOpen()) closeShortcuts();
      else openShortcuts();
      return;
    }
    if (isShortcutDialogOpen()) return;

    const inMediaControls = Boolean(
      target && getControlsRoots().some((root) => root?.contains(target))
    );
    if (
      target &&
      (isEditableTarget(target) ||
        target.tagName === 'A' ||
        (target.tagName === 'BUTTON' &&
          (!inMediaControls || e.code === 'Space' || e.key === 'Enter')))
    ) {
      return;
    }

    const m = getActiveMedia();
    const isMediaFocused = target?.tagName === 'VIDEO' || target?.tagName === 'AUDIO';
    const duration = Number.isFinite(m.duration) && m.duration > 0 ? m.duration : 0;

    if (e.shiftKey && (e.key === 'N' || e.key === 'n')) {
      const nextId = getNextId();
      if (nextId) {
        e.preventDefault();
        void navigateEpisode(nextId, true, true);
      }
      return;
    }
    if (e.shiftKey && (e.key === 'P' || e.key === 'p')) {
      const prevId = getPrevId();
      if (prevId) {
        e.preventDefault();
        void navigateEpisode(prevId, true, true);
      }
      return;
    }

    if (e.key === '<' || (e.shiftKey && e.code === 'Comma')) {
      e.preventDefault();
      stepRate(-1);
      return;
    }
    if (e.key === '>' || (e.shiftKey && e.code === 'Period')) {
      e.preventDefault();
      stepRate(1);
      return;
    }

    if (!isMediaFocused) {
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay(m);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(m, -5, duration);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(m, 5, duration);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        adjustVolume(m, 0.05);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        adjustVolume(m, -0.05);
        return;
      }
    }

    const key = e.key.toLowerCase();
    if (key === 'k') {
      e.preventDefault();
      togglePlay(m);
    } else if (key === 'j') {
      e.preventDefault();
      seekBy(m, -10, duration);
    } else if (key === 'l') {
      e.preventDefault();
      seekBy(m, 10, duration);
    } else if (key === 'm') {
      e.preventDefault();
      m.muted = !m.muted;
      showHud(m.muted ? '已静音' : '取消静音');
    } else if (key === 'f' && baseMediaType === 'video' && !isAudioMode()) {
      e.preventDefault();
      toggleFullscreen();
    } else if (key === 't' && baseMediaType === 'video') {
      e.preventDefault();
      toggleTheater();
    } else if (!e.shiftKey && /^[0-9]$/.test(e.key) && duration > 0) {
      e.preventDefault();
      const pct = Number(e.key) * 10;
      m.currentTime = (duration * pct) / 100;
      showHud(`跳转到 ${pct}%`);
    }
  });
}
