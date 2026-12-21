import { iconSvg } from '../player-icons';
import { applyNavLinkAttrs, el, iconSpan } from './dom';
import { createSettingsMenu } from './settings-menu';

export interface VideoControlsOptions {
  prevHref?: string;
  nextHref?: string;
  hasAudioSwitch?: boolean;
  directLinkHref?: string;
  isMifa?: boolean;
}

export interface AudioCardOptions {
  hidden?: boolean;
  eyebrow: string;
  eyebrowMuted?: string;
  title: string;
  prevHref?: string;
  nextHref?: string;
  showSwitchToVideo?: boolean;
  downloadUrl?: string;
  downloadFilename?: string;
  directLinkHref?: string;
  isMifa?: boolean;
}

function makeToggleIcons(
  onName: 'play' | 'vol-on' | 'fs-enter',
  offName: 'pause' | 'vol-off' | 'fs-exit',
  onSize: number,
  offSize: number,
  onKey: string,
  offKey: string,
  onCls = 'inline-flex items-center justify-center'
): [HTMLSpanElement, HTMLSpanElement] {
  const on = iconSpan(onName, onSize, onCls);
  on.setAttribute('data-vc', onKey);
  const off = iconSpan(offName, offSize, 'inline-flex items-center justify-center');
  off.setAttribute('data-vc', offKey);
  off.hidden = true;
  return [on, off];
}

export function createVideoControls(opts: VideoControlsOptions): HTMLDivElement {
  const root = el(
    'div',
    'pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-0 px-0 pt-2 pb-0 text-white select-none data-[visible=0]:opacity-0',
    { id: 'video-controls', 'data-visible': '1' }
  );

  const row = el('div', 'flex items-center justify-between gap-2 px-1.5 sm:px-2.5');
  const left = el('div', 'flex items-center gap-0.5 sm:gap-1');

  const prevA = el('a', 'vc-interactive vc-btn vc-btn-video vc-vbtn w-7 sm:w-8', {
    'data-player-nav': 'prev',
    'aria-label': '上一集',
    title: '上一集 (Shift+P)',
  });
  applyNavLinkAttrs(prevA, opts.prevHref);
  prevA.innerHTML = iconSvg('prev', 16);

  const playBtn = el('button', 'vc-interactive vc-btn vc-btn-video vc-vbtn', {
    type: 'button',
    'data-vc': 'play-btn',
    'aria-label': '播放',
  });
  playBtn.append(
    ...makeToggleIcons(
      'play',
      'pause',
      19,
      17,
      'icon-play',
      'icon-pause',
      'inline-flex translate-x-[0.5px] items-center justify-center'
    )
  );

  const nextA = el('a', 'vc-interactive vc-btn vc-btn-video vc-vbtn w-7 sm:w-8', {
    'data-player-nav': 'next',
    'aria-label': '下一集',
    title: '下一集 (Shift+N)',
  });
  applyNavLinkAttrs(nextA, opts.nextHref);
  nextA.innerHTML = iconSvg('next', 16);

  const timeEl = el(
    'span',
    'px-1 text-[12px] font-medium tabular-nums text-white/90 [filter:drop-shadow(0_1px_2px_rgba(0,0,0,0.85))_drop-shadow(0_0_6px_rgba(0,0,0,0.35))] sm:text-[13px]',
    { 'data-vc': 'time' }
  );
  timeEl.textContent = '00:00 / 00:00';
  left.append(prevA, playBtn, nextA, timeEl);

  const right = el('div', 'flex items-center gap-0.5 sm:gap-1');
  right.appendChild(
    createSettingsMenu({
      theme: 'video',
      showModeSwitch: Boolean(opts.hasAudioSwitch),
      modeSwitchLabel: '纯音频模式',
      modeSwitchIcon: 'headphones',
      showTheater: true,
      directLinkHref: opts.directLinkHref,
      isMifa: opts.isMifa,
    })
  );

  const volWrap = el('div', 'flex items-center gap-1');
  const muteBtn = el('button', 'vc-interactive vc-btn vc-btn-video vc-vbtn', {
    type: 'button',
    'data-vc': 'mute-btn',
    'aria-label': '静音',
  });
  muteBtn.append(...makeToggleIcons('vol-on', 'vol-off', 18, 18, 'icon-vol-on', 'icon-vol-off'));
  volWrap.append(
    muteBtn,
    el('input', 'vc-interactive mr-1 ml-0.5 hidden h-1 w-16 cursor-pointer rounded-full sm:block', {
      type: 'range',
      'data-vc': 'volume',
      'data-theme': 'video',
      min: '0',
      max: '1',
      step: '0.05',
      value: '1',
      'aria-label': '音量',
      style: '--vol-pct: 100%',
    })
  );

  const fsBtn = el('button', 'vc-interactive vc-btn vc-btn-video vc-vbtn', {
    type: 'button',
    'data-vc': 'fs-btn',
    'aria-label': '全屏',
  });
  fsBtn.append(...makeToggleIcons('fs-enter', 'fs-exit', 18, 18, 'icon-fs-enter', 'icon-fs-exit'));
  right.append(volWrap, fsBtn);
  row.append(left, right);

  const progress = el(
    'div',
    'vc-progress pointer-events-auto relative flex w-full cursor-pointer touch-none items-end pt-1 pb-0 outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-0',
    {
      'data-vc': 'progress',
      role: 'slider',
      tabindex: '0',
      'aria-label': '播放进度',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
    }
  );
  const hoverTime = el(
    'div',
    'pointer-events-none absolute bottom-full left-0 z-20 mb-9 -translate-x-1/2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-medium leading-tight tabular-nums text-white shadow-sm backdrop-blur-sm sm:mb-10',
    { 'data-vc': 'hover-time', hidden: true }
  );
  hoverTime.textContent = '00:00';
  const track = el(
    'div',
    'relative h-[3px] w-full rounded-none bg-white/30 shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:h-[3.5px]'
  );
  const fill = el(
    'div',
    'vc-progress-fill absolute inset-0 origin-bottom rounded-none transition-transform duration-150 ease-[var(--ease-out)]'
  );
  fill.append(
    el('div', 'pointer-events-none absolute inset-y-0 left-0 rounded-none bg-white/45', {
      'data-vc': 'buffered',
      style: 'width: 0%',
    }),
    el('div', 'pointer-events-none absolute inset-y-0 left-0 rounded-none bg-white', {
      'data-vc': 'played',
      style: 'width: 0%',
    })
  );
  track.append(
    fill,
    el(
      'div',
      'vc-progress-thumb pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 rounded-full bg-white opacity-0 shadow-[0_1px_3px_rgba(0,0,0,0.6)] transition-[transform,opacity] duration-150 ease-[var(--ease-out)]',
      { 'data-vc': 'thumb', style: 'left: 0%' }
    )
  );
  progress.append(hoverTime, track);
  root.append(row, progress);
  return root;
}

export function createAudioCard(opts: AudioCardOptions): {
  card: HTMLDivElement;
  controls: HTMLDivElement;
  slot: HTMLDivElement;
} {
  const card = el('div', 'grid gap-5', {
    id: 'audio-card',
    'data-playing': '0',
    hidden: Boolean(opts.hidden),
  });

  const header = el('div', 'flex items-start gap-4');
  const badge = el(
    'div',
    'audio-cover-badge flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent transition-shadow duration-200 ease-[var(--ease-out)] sm:h-14 sm:w-14'
  );
  badge.innerHTML = iconSvg('headphones', 26);

  const meta = el('div', 'min-w-0 flex-1');
  const eyebrow = el('div', 'flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-accent');
  const ebMain = el('span');
  ebMain.textContent = opts.eyebrow;
  eyebrow.appendChild(ebMain);
  if (opts.eyebrowMuted) {
    const ebMuted = el('span', 'text-muted');
    ebMuted.textContent = opts.eyebrowMuted;
    eyebrow.appendChild(ebMuted);
  }
  const titleEl = el(
    'div',
    'mt-1 text-[1rem] font-semibold leading-snug break-words text-text sm:text-[1.12rem]',
    { 'data-audio-card-title': '' }
  );
  titleEl.textContent = opts.title;
  meta.append(eyebrow, titleEl);
  header.append(badge, meta);

  if (opts.showSwitchToVideo) {
    const switchBtn = el(
      'button',
      'vc-btn vc-btn-audio inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-text focus-visible:outline-2 focus-visible:outline-accent',
      { type: 'button', 'data-player-mode-toggle': '', hidden: Boolean(opts.isMifa) }
    );
    switchBtn.innerHTML = iconSvg('video', 14);
    const label = el('span');
    label.textContent = '切回视频';
    switchBtn.appendChild(label);
    header.appendChild(switchBtn);
  }

  const slot = el('div', 'hidden', { 'data-audio-slot': '' });
  const controls = el('div', 'grid gap-3.5 border-t border-border/70 pt-4 select-none', {
    id: 'audio-controls',
  });

  const progSection = el('div', 'grid gap-1.5');
  const progress = el(
    'div',
    'group/bar relative flex cursor-pointer items-center py-2 outline-none focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-accent/40',
    { 'data-vc': 'progress', role: 'slider', tabindex: '0', 'aria-label': '播放进度', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }
  );
  const hoverTime = el(
    'div',
    'pointer-events-none absolute -top-7 left-0 -translate-x-1/2 rounded-md bg-text px-1.5 py-0.5 text-[11px] font-medium leading-tight tabular-nums text-bg shadow-xs',
    { 'data-vc': 'hover-time', hidden: true }
  );
  hoverTime.textContent = '00:00';
  const track = el('div', 'relative h-1.5 w-full rounded-full');
  const barFill = el(
    'div',
    'absolute inset-0 origin-center rounded-full bg-border/80 transition-transform duration-150 ease-[var(--ease-out)] group-hover/bar:scale-y-[1.33] group-data-[dragging=1]/bar:scale-y-[1.33]'
  );
  barFill.append(
    el('div', 'pointer-events-none absolute inset-y-0 left-0 rounded-full bg-accent/20', { 'data-vc': 'buffered', style: 'width: 0%' }),
    el('div', 'pointer-events-none absolute inset-y-0 left-0 rounded-full bg-accent', { 'data-vc': 'played', style: 'width: 0%' })
  );
  track.append(
    barFill,
    el('div', 'pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-surface bg-accent shadow-xs transition-transform duration-150 ease-[var(--ease-out)] group-hover/bar:scale-115 group-focus-visible/bar:scale-115 group-data-[dragging=1]/bar:scale-120', { 'data-vc': 'thumb', style: 'left: 0%' })
  );
  progress.append(hoverTime, track);

  const times = el('div', 'flex items-center justify-between text-xs tabular-nums text-muted');
  const timeCur = el('span', '', { 'data-vc': 'time-current' });
  timeCur.textContent = '00:00';
  const timeDur = el('span', '', { 'data-vc': 'time-duration' });
  timeDur.textContent = '00:00';
  times.append(timeCur, timeDur);
  progSection.append(progress, times);

  const btnRow = el('div', 'grid grid-cols-[1fr_auto_1fr] items-center gap-2');
  const leftCol = el('div', 'justify-self-start');
  leftCol.appendChild(
    createSettingsMenu({
      theme: 'audio',
      showModeSwitch: opts.showSwitchToVideo,
      modeSwitchLabel: '切回视频',
      modeSwitchIcon: 'video',
      downloadUrl: opts.downloadUrl,
      downloadFilename: opts.downloadFilename,
      directLinkHref: opts.directLinkHref,
      isMifa: opts.isMifa,
    })
  );

  const midCol = el('div', 'flex items-center gap-1 justify-self-center sm:gap-2');
  const prevA = el('a', 'vc-btn vc-btn-audio-ghost vc-abtn', { 'data-player-nav': 'prev', 'aria-label': '上一集', title: '上一集 (Shift+P)' });
  applyNavLinkAttrs(prevA, opts.prevHref);
  prevA.innerHTML = iconSvg('prev', 16);
  const seekBack = el('button', 'vc-btn vc-btn-audio-ghost vc-abtn', { type: 'button', 'data-vc': 'seek-back', 'aria-label': '快退 10 秒', title: '快退 10 秒 (J)' });
  seekBack.innerHTML = iconSvg('seek-back', 18);
  const playBtn = el('button', 'vc-btn vc-btn-primary inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-0 bg-accent text-white shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent', { type: 'button', 'data-vc': 'play-btn', 'aria-label': '播放' });
  playBtn.append(...makeToggleIcons('play', 'pause', 22, 20, 'icon-play', 'icon-pause', 'inline-flex translate-x-[1.5px] items-center justify-center'));
  const seekFwd = el('button', 'vc-btn vc-btn-audio-ghost vc-abtn', { type: 'button', 'data-vc': 'seek-fwd', 'aria-label': '快进 10 秒', title: '快进 10 秒 (L)' });
  seekFwd.innerHTML = iconSvg('seek-fwd', 18);
  const nextA = el('a', 'vc-btn vc-btn-audio-ghost vc-abtn', { 'data-player-nav': 'next', 'aria-label': '下一集', title: '下一集 (Shift+N)' });
  applyNavLinkAttrs(nextA, opts.nextHref);
  nextA.innerHTML = iconSvg('next', 16);
  midCol.append(prevA, seekBack, playBtn, seekFwd, nextA);

  const rightCol = el('div', 'flex items-center gap-2 justify-self-end');
  const muteBtn = el('button', 'vc-btn vc-btn-audio-ghost inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-muted focus-visible:outline-2 focus-visible:outline-accent', { type: 'button', 'data-vc': 'mute-btn', 'aria-label': '静音' });
  muteBtn.append(...makeToggleIcons('vol-on', 'vol-off', 18, 18, 'icon-vol-on', 'icon-vol-off'));
  rightCol.append(
    muteBtn,
    el('input', 'hidden h-1 w-20 cursor-pointer rounded-full sm:block', { type: 'range', 'data-vc': 'volume', 'data-theme': 'audio', min: '0', max: '1', step: '0.05', value: '1', 'aria-label': '音量', style: '--vol-pct: 100%' })
  );

  btnRow.append(leftCol, midCol, rightCol);
  controls.append(progSection, btnRow);
  card.append(header, slot, controls);
  return { card, controls, slot };
}
