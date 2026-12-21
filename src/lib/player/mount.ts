import { PLAYBACK_SPEEDS } from '../../constants/player';
import { bindMediaControls } from '../media-controls';
import { formatClockTime } from '../player-storage';
import { createAudioCard, createVideoControls } from './controls-ui';
import { createShortcutDialog } from './dom';

export interface MountManagerOptions {
  primaryMedia: HTMLMediaElement;
  mediaType: 'video' | 'audio';
  playerShell: HTMLElement | null;
  videoStage: HTMLElement | null;
  audioCardSlot: HTMLElement | null;
  catLabel: string;
  seriesLabel: string;
  seriesIsRoot: boolean;
  isMifa: boolean;
  isLocked: () => boolean;
  isAudioMode: () => boolean;
  getEpisodeInfo: () => {
    title: string;
    prevHref?: string;
    nextHref?: string;
    videoSrc: string;
    switchAudioUrl: string;
  };
  onRateSelect: (rate: number) => void;
  onHud: (text: string) => void;
  onToggleFullscreen: () => void;
  onRegisterMedia: (el: HTMLMediaElement) => void;
  onAttachListeners: (el: HTMLMediaElement) => void;
  onWireContainer: (container: HTMLElement) => void;
}

export function createPlayerMountManager(opts: MountManagerOptions) {
  let vcRoot: HTMLDivElement | null = null;
  let acRoot: HTMLDivElement | null = null;
  let audioCard: HTMLDivElement | null = null;
  let audioSwitchEl: HTMLAudioElement | null = null;
  let shortcutDialog: HTMLDialogElement | null = null;

  const ensureShortcutDialog = (): HTMLDialogElement | null => {
    if (shortcutDialog) return shortcutDialog;
    if (!opts.playerShell) return null;
    shortcutDialog = createShortcutDialog(opts.mediaType === 'video');
    opts.playerShell.appendChild(shortcutDialog);
    shortcutDialog.querySelector('#shortcut-close-btn')?.addEventListener('click', () => {
      if (shortcutDialog?.open) shortcutDialog.close();
    });
    shortcutDialog.addEventListener('click', (e) => {
      if (e.target === shortcutDialog && shortcutDialog?.open) shortcutDialog.close();
    });
    return shortcutDialog;
  };

  const openShortcuts = () => {
    const dlg = ensureShortcutDialog();
    if (dlg && !dlg.open) dlg.showModal();
  };

  const closeShortcuts = () => {
    if (shortcutDialog?.open) shortcutDialog.close();
  };

  const mountPrimaryControls = (): void => {
    const info = opts.getEpisodeInfo();
    opts.onRegisterMedia(opts.primaryMedia);
    opts.onAttachListeners(opts.primaryMedia);

    if (
      opts.mediaType === 'video' &&
      opts.videoStage &&
      opts.primaryMedia instanceof HTMLVideoElement
    ) {
      vcRoot = createVideoControls({
        prevHref: info.prevHref,
        nextHref: info.nextHref,
        hasAudioSwitch: Boolean(info.switchAudioUrl),
        directLinkHref: info.videoSrc,
        isMifa: opts.isMifa,
      });
      opts.videoStage.appendChild(vcRoot);
      opts.onWireContainer(vcRoot);
      bindMediaControls({
        media: opts.primaryMedia,
        root: vcRoot,
        speeds: PLAYBACK_SPEEDS,
        isLocked: opts.isLocked,
        formatTime: formatClockTime,
        onRateSelect: opts.onRateSelect,
        onHud: opts.onHud,
        autoHideStage: opts.videoStage,
        onToggleFullscreen: () => {
          if (!opts.isAudioMode()) opts.onToggleFullscreen();
        },
      });
    } else if (opts.mediaType === 'audio' && opts.audioCardSlot) {
      const built = createAudioCard({
        hidden: opts.isMifa,
        eyebrow: `${opts.catLabel}${!opts.seriesIsRoot ? ` · ${opts.seriesLabel}` : ''}`,
        title: info.title,
        prevHref: info.prevHref,
        nextHref: info.nextHref,
        downloadUrl: info.videoSrc,
        downloadFilename: `${info.title}.mp3`,
        directLinkHref: info.videoSrc,
        isMifa: opts.isMifa,
      });
      built.slot.appendChild(opts.primaryMedia);
      audioCard = built.card;
      acRoot = built.controls;
      opts.audioCardSlot.appendChild(audioCard);
      opts.onWireContainer(audioCard);
      bindMediaControls({
        media: opts.primaryMedia,
        root: acRoot,
        speeds: PLAYBACK_SPEEDS,
        isLocked: opts.isLocked,
        formatTime: formatClockTime,
        onRateSelect: opts.onRateSelect,
        onHud: opts.onHud,
      });
    }
  };

  const ensureAudioSwitchCard = () => {
    const info = opts.getEpisodeInfo();
    if (opts.mediaType !== 'video' || !opts.playerShell || !info.switchAudioUrl) return null;
    if (audioCard && audioSwitchEl && acRoot) return { audioCard, audioEl: audioSwitchEl };

    const audioEl = document.createElement('audio');
    audioEl.id = 'audio-player';
    audioEl.className = 'hidden';
    audioEl.preload = 'none';
    audioEl.dataset.src = info.switchAudioUrl;

    const built = createAudioCard({
      hidden: true,
      eyebrow: '纯音频播放中',
      eyebrowMuted: `· ${opts.catLabel}`,
      title: info.title,
      prevHref: info.prevHref,
      nextHref: info.nextHref,
      showSwitchToVideo: true,
      directLinkHref: info.switchAudioUrl,
      isMifa: opts.isMifa,
    });
    built.slot.appendChild(audioEl);
    opts.playerShell.appendChild(built.card);

    audioCard = built.card;
    audioSwitchEl = audioEl;
    acRoot = built.controls;

    opts.onRegisterMedia(audioEl);
    opts.onAttachListeners(audioEl);
    opts.onWireContainer(audioCard);
    bindMediaControls({
      media: audioEl,
      root: acRoot,
      speeds: PLAYBACK_SPEEDS,
      isLocked: opts.isLocked,
      formatTime: formatClockTime,
      onRateSelect: opts.onRateSelect,
      onHud: opts.onHud,
    });
    return { audioCard, audioEl };
  };

  return {
    mountPrimaryControls,
    ensureAudioSwitchCard,
    openShortcuts,
    closeShortcuts,
    isShortcutDialogOpen: () => Boolean(shortcutDialog?.open),
    getControlsRoots: () => [vcRoot, acRoot],
    getAudioSwitchNodes: () => ({ audioCard, audioEl: audioSwitchEl }),
    getAudioCardTitleEl: () =>
      audioCard?.querySelector<HTMLElement>('[data-audio-card-title]') || null,
  };
}
