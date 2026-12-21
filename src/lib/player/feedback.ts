export interface PlayerFeedback {
  showHud: (text: string) => void;
  showResumeToast: (text: string, durationMs?: number) => void;
  hideResumeToast: (immediate?: boolean) => void;
}

export function createPlayerFeedback(
  hud: HTMLElement | null,
  resumeBar: HTMLElement | null,
  resumeText: HTMLElement | null
): PlayerFeedback {
  let hudTimer: number | undefined;
  let resumeHideTimer: number | undefined;
  let resumeUnmountTimer: number | undefined;

  function showHud(text: string): void {
    if (!hud) return;
    hud.textContent = text;
    hud.hidden = false;
    clearTimeout(hudTimer);
    hudTimer = window.setTimeout(() => {
      hud.hidden = true;
    }, 950);
  }

  function hideResumeToast(immediate = false): void {
    if (!resumeBar) return;
    clearTimeout(resumeHideTimer);
    clearTimeout(resumeUnmountTimer);
    resumeBar.dataset.open = '0';
    if (immediate) {
      resumeBar.hidden = true;
      return;
    }
    resumeUnmountTimer = window.setTimeout(() => {
      if (resumeBar.dataset.open === '0') {
        resumeBar.hidden = true;
      }
    }, 220);
  }

  function showResumeToast(text: string, durationMs = 5000): void {
    if (!resumeBar || !resumeText) return;
    clearTimeout(resumeHideTimer);
    clearTimeout(resumeUnmountTimer);
    resumeText.textContent = text;
    resumeBar.hidden = false;
    requestAnimationFrame(() => {
      resumeBar.dataset.open = '1';
    });
    resumeHideTimer = window.setTimeout(() => {
      hideResumeToast(false);
    }, durationMs);
  }

  if (resumeBar) {
    resumeBar.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      clearTimeout(resumeHideTimer);
    });
    resumeBar.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch' || resumeBar.hidden || resumeBar.dataset.open === '0') return;
      clearTimeout(resumeHideTimer);
      resumeHideTimer = window.setTimeout(() => {
        hideResumeToast(false);
      }, 1800);
    });
  }

  return { showHud, showResumeToast, hideResumeToast };
}
