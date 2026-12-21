export interface BindMediaControlsOptions {
  media: HTMLMediaElement;
  root: HTMLElement;
  speeds: readonly number[];
  isLocked: () => boolean;
  formatTime: (sec: number) => string;
  onRateSelect: (rate: number) => void;
  onHud?: (text: string) => void;
  autoHideStage?: HTMLElement | null;
  onToggleFullscreen?: () => void;
}

export function bindMediaControls(options: BindMediaControlsOptions): void {
  const {
    media,
    root,
    speeds,
    isLocked,
    formatTime,
    onRateSelect,
    onHud,
    autoHideStage,
    onToggleFullscreen,
  } = options;

  const q = <T extends HTMLElement = HTMLElement>(key: string): T | null =>
    root.querySelector<T>(`[data-vc="${key}"]`);

  const playBtn = q<HTMLButtonElement>('play-btn');
  const iconPlay = q('icon-play');
  const iconPause = q('icon-pause');
  const seekBackBtn = q<HTMLButtonElement>('seek-back');
  const seekFwdBtn = q<HTMLButtonElement>('seek-fwd');
  const timeEl = q('time');
  const timeCurrentEl = q('time-current');
  const timeDurationEl = q('time-duration');
  const progressEl = q('progress');
  const bufferedEl = q('buffered');
  const playedEl = q('played');
  const thumbEl = q('thumb');
  const hoverTimeEl = q('hover-time');
  const rateWrap = q('rate-wrap');
  const rateBtn = q<HTMLButtonElement>('rate-btn');
  const rateMenu = q('rate-menu');
  const rateItems = Array.from(rateMenu?.querySelectorAll<HTMLButtonElement>('button[data-rate]') || []);
  const muteBtn = q<HTMLButtonElement>('mute-btn');
  const iconVolOn = q('icon-vol-on');
  const iconVolOff = q('icon-vol-off');
  const volumeEl = q<HTMLInputElement>('volume');
  const fsBtn = q<HTMLButtonElement>('fs-btn');
  const iconFsEnter = q('icon-fs-enter');
  const iconFsExit = q('icon-fs-exit');

  const audioCard = root.closest<HTMLElement>('#audio-card');
  const enableAutoHide = Boolean(autoHideStage && media instanceof HTMLVideoElement);

  let isDraggingProgress = false;
  let isHoveringControls = false;
  let hideControlsTimer: number | undefined;

  const isRateMenuOpen = () => Boolean(rateMenu && !rateMenu.hidden);
  const isControlsVisible = () => root.dataset.visible !== '0';

  function setControlsVisible(visible: boolean) {
    root.dataset.visible = visible ? '1' : '0';
  }

  function scheduleHideControls() {
    if (!enableAutoHide) return;
    clearTimeout(hideControlsTimer);
    if (media.paused || media.ended || isHoveringControls || isDraggingProgress || isRateMenuOpen()) {
      setControlsVisible(true);
      return;
    }
    hideControlsTimer = window.setTimeout(() => {
      if (!media.paused && !isHoveringControls && !isDraggingProgress && !isRateMenuOpen()) {
        setControlsVisible(false);
      }
    }, 2500);
  }

  function showControlsTemporarily() {
    if (!enableAutoHide) return;
    setControlsVisible(true);
    scheduleHideControls();
  }

  function getDuration(): number {
    return Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0;
  }

  function syncPlayState() {
    const playing = !media.paused && !media.ended;
    const playingFlag = playing ? '1' : '0';
    root.dataset.playing = playingFlag;
    if (audioCard) audioCard.dataset.playing = playingFlag;
    if (iconPlay) iconPlay.hidden = playing;
    if (iconPause) iconPause.hidden = !playing;
    playBtn?.setAttribute('aria-label', playing ? '暂停' : '播放');
    if (enableAutoHide) {
      if (playing) {
        scheduleHideControls();
      } else {
        clearTimeout(hideControlsTimer);
        setControlsVisible(true);
      }
    }
  }

  function applyProgressVisual(current: number, duration: number) {
    const ratio = duration > 0 ? Math.min(1, Math.max(0, current / duration)) : 0;
    const pct = `${ratio * 100}%`;
    if (playedEl) playedEl.style.width = pct;
    if (thumbEl) thumbEl.style.left = pct;
    if (progressEl) {
      progressEl.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    }
    if (timeEl) {
      timeEl.textContent = `${formatTime(current)} / ${formatTime(duration)}`;
    }
    if (timeCurrentEl) {
      timeCurrentEl.textContent = formatTime(current);
    }
    if (timeDurationEl) {
      timeDurationEl.textContent = formatTime(duration);
    }
  }

  function syncBuffered() {
    if (!bufferedEl) return;
    const duration = getDuration();
    if (!duration || !media.buffered.length) {
      bufferedEl.style.width = '0%';
      return;
    }
    let end = 0;
    const cur = media.currentTime;
    for (let i = 0; i < media.buffered.length; i++) {
      if (media.buffered.start(i) <= cur && cur <= media.buffered.end(i)) {
        end = media.buffered.end(i);
        break;
      }
      if (media.buffered.end(i) > end) {
        end = media.buffered.end(i);
      }
    }
    const pct = Math.min(100, Math.max(0, (end / duration) * 100));
    bufferedEl.style.width = `${pct}%`;
  }

  function syncVolume() {
    const muted = media.muted || media.volume === 0;
    if (iconVolOn) iconVolOn.hidden = muted;
    if (iconVolOff) iconVolOff.hidden = !muted;
    muteBtn?.setAttribute('aria-label', muted ? '取消静音' : '静音');
    if (volumeEl) {
      const val = muted ? 0 : media.volume;
      volumeEl.value = String(val);
      volumeEl.style.setProperty('--vol-pct', `${Math.round(val * 100)}%`);
    }
  }

  function syncRate() {
    const rate = media.playbackRate || 1;
    if (rateBtn) rateBtn.textContent = `${rate}×`;
    rateItems.forEach((btn) => {
      btn.setAttribute('aria-checked', String(Number(btn.dataset.rate) === rate));
    });
  }

  function syncFullscreen() {
    if (!fsBtn) return;
    const isFs = Boolean(document.fullscreenElement);
    if (iconFsEnter) iconFsEnter.hidden = isFs;
    if (iconFsExit) iconFsExit.hidden = !isFs;
    fsBtn.setAttribute('aria-label', isFs ? '退出全屏' : '全屏');
  }

  function closeRateMenu() {
    if (!rateMenu || rateMenu.hidden) return;
    rateMenu.hidden = true;
    rateBtn?.setAttribute('aria-expanded', 'false');
    scheduleHideControls();
  }

  function getRatioFromEvent(e: PointerEvent): number {
    if (!progressEl) return 0;
    const rect = progressEl.getBoundingClientRect();
    if (!rect.width) return 0;
    return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
  }

  // Prevent mouse click focus from trapping Space shortcut on control buttons
  root.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest('button');
    if (target && e.detail > 0) {
      target.blur();
    }
  });

  playBtn?.addEventListener('click', () => {
    if (isLocked()) return;
    if (media.paused) media.play().catch(() => {});
    else media.pause();
  });

  seekBackBtn?.addEventListener('click', () => {
    if (isLocked()) return;
    media.currentTime = Math.max(0, media.currentTime - 10);
    onHud?.('-10秒');
  });

  seekFwdBtn?.addEventListener('click', () => {
    if (isLocked()) return;
    const duration = getDuration();
    media.currentTime = Math.min(duration || Infinity, media.currentTime + 10);
    onHud?.('+10秒');
  });

  // Progress bar dragging & hover preview
  if (progressEl) {
    const updateHover = (e: PointerEvent) => {
      if (!hoverTimeEl) return;
      const duration = getDuration();
      if (!duration) {
        hoverTimeEl.hidden = true;
        return;
      }
      const ratio = getRatioFromEvent(e);
      hoverTimeEl.textContent = formatTime(ratio * duration);
      hoverTimeEl.style.left = `${ratio * 100}%`;
      hoverTimeEl.hidden = false;
    };

    progressEl.addEventListener('pointerdown', (e) => {
      if (isLocked() || e.button !== 0) return;
      e.preventDefault();
      isDraggingProgress = true;
      progressEl.dataset.dragging = '1';
      progressEl.setPointerCapture?.(e.pointerId);
      if (enableAutoHide) {
        setControlsVisible(true);
        clearTimeout(hideControlsTimer);
      }
      const duration = getDuration();
      const ratio = getRatioFromEvent(e);
      if (duration > 0) {
        const target = ratio * duration;
        applyProgressVisual(target, duration);
        media.currentTime = target;
      }
      updateHover(e);
    });

    progressEl.addEventListener('pointermove', (e) => {
      updateHover(e);
      if (!isDraggingProgress) return;
      const duration = getDuration();
      if (duration > 0) {
        const target = getRatioFromEvent(e) * duration;
        applyProgressVisual(target, duration);
        media.currentTime = target;
      }
    });

    const endDrag = (e: PointerEvent) => {
      if (!isDraggingProgress) return;
      isDraggingProgress = false;
      delete progressEl.dataset.dragging;
      progressEl.releasePointerCapture?.(e.pointerId);
      scheduleHideControls();
    };
    progressEl.addEventListener('pointerup', endDrag);
    progressEl.addEventListener('pointercancel', endDrag);
    progressEl.addEventListener('pointerleave', () => {
      if (hoverTimeEl && !isDraggingProgress) hoverTimeEl.hidden = true;
    });

    progressEl.addEventListener('keydown', (e) => {
      if (isLocked()) return;
      const duration = getDuration();
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        media.currentTime = Math.max(0, media.currentTime - 5);
        onHud?.('-5秒');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        media.currentTime = Math.min(duration || Infinity, media.currentTime + 5);
        onHud?.('+5秒');
      }
    });
  }

  // Rate menu
  rateBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!rateMenu) return;
    const willOpen = rateMenu.hidden;
    rateMenu.hidden = !willOpen;
    rateBtn.setAttribute('aria-expanded', String(willOpen));
    if (enableAutoHide) {
      if (willOpen) {
        clearTimeout(hideControlsTimer);
        setControlsVisible(true);
      } else {
        scheduleHideControls();
      }
    }
  });
  rateItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      const rate = Number(btn.dataset.rate);
      if (!speeds.includes(rate)) return;
      onRateSelect(rate);
      closeRateMenu();
    });
  });
  document.addEventListener('click', (e) => {
    const target = e.target as Node | null;
    if (isRateMenuOpen() && target && !rateWrap?.contains(target)) {
      closeRateMenu();
    }
  });

  // Volume & mute
  muteBtn?.addEventListener('click', () => {
    media.muted = !media.muted;
    if (!media.muted && media.volume === 0) {
      media.volume = 0.5;
    }
    onHud?.(media.muted ? '已静音' : `音量 ${Math.round(media.volume * 100)}%`);
  });
  volumeEl?.addEventListener('input', () => {
    const val = Number(volumeEl.value);
    media.volume = val;
    media.muted = val === 0;
  });

  // Fullscreen (video only)
  if (fsBtn && onToggleFullscreen) {
    fsBtn.addEventListener('click', onToggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreen);
  }

  // Video stage interactions & auto-hide
  if (enableAutoHide && autoHideStage) {
    let lastPointerType = 'mouse';
    media.addEventListener('pointerdown', (e) => {
      lastPointerType = (e as PointerEvent).pointerType || 'mouse';
    });
    media.addEventListener('click', () => {
      if (isLocked()) return;
      if (isRateMenuOpen()) {
        closeRateMenu();
        return;
      }
      if (lastPointerType === 'touch' && !isControlsVisible() && !media.paused) {
        showControlsTemporarily();
        return;
      }
      if (media.paused) media.play().catch(() => {});
      else media.pause();
      showControlsTemporarily();
    });
    if (onToggleFullscreen) {
      media.addEventListener('dblclick', onToggleFullscreen);
    }

    root.addEventListener('pointerenter', () => {
      isHoveringControls = true;
      clearTimeout(hideControlsTimer);
      setControlsVisible(true);
    });
    root.addEventListener('pointerleave', () => {
      isHoveringControls = false;
      scheduleHideControls();
    });
    autoHideStage.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') {
        showControlsTemporarily();
      }
    });
    autoHideStage.addEventListener('pointerleave', () => {
      if (!media.paused && !isDraggingProgress && !isRateMenuOpen()) {
        clearTimeout(hideControlsTimer);
        setControlsVisible(false);
      }
    });
  }

  // Media state listeners
  media.addEventListener('play', syncPlayState);
  media.addEventListener('pause', syncPlayState);
  media.addEventListener('ended', syncPlayState);
  media.addEventListener('loadedmetadata', () => {
    applyProgressVisual(media.currentTime, getDuration());
    syncBuffered();
    syncRate();
  });
  media.addEventListener('durationchange', () => {
    applyProgressVisual(media.currentTime, getDuration());
  });
  media.addEventListener('timeupdate', () => {
    if (!isDraggingProgress) {
      applyProgressVisual(media.currentTime, getDuration());
    }
  });
  media.addEventListener('seeking', () => {
    if (!isDraggingProgress) {
      applyProgressVisual(media.currentTime, getDuration());
    }
  });
  media.addEventListener('progress', syncBuffered);
  media.addEventListener('volumechange', syncVolume);
  media.addEventListener('ratechange', syncRate);

  // Initial sync
  syncPlayState();
  applyProgressVisual(media.currentTime, getDuration());
  syncBuffered();
  syncVolume();
  syncRate();
  syncFullscreen();
}
