import { PLAYBACK_SPEEDS } from '../../constants/player';
import { iconSvg } from '../player-icons';
import { toDownloadUrl } from '../url';
import { el } from './dom';
import { MEDIA_SOURCES } from './source-store';

export interface SettingsMenuOptions {
  theme: 'video' | 'audio';
  showModeSwitch?: boolean;
  modeSwitchLabel?: string;
  modeSwitchIcon?: 'headphones' | 'video';
  showTheater?: boolean;
  downloadUrl?: string;
  downloadFilename?: string;
  directLinkHref?: string;
  isMifa?: boolean;
}

export function createSettingsMenu(opts: SettingsMenuOptions): HTMLDivElement {
  const isVideo = opts.theme === 'video';
  const wrap = el('div', 'relative', { 'data-vc': 'settings-wrap' });

  const btn = el(
    'button',
    isVideo
      ? 'vc-btn vc-interactive vc-btn-video vc-vbtn'
      : 'vc-btn vc-btn-audio-ghost inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-surface-subtle/75 text-muted focus-visible:outline-2 focus-visible:outline-accent',
    {
      type: 'button',
      'data-vc': 'settings-btn',
      'aria-label': '播放设置',
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
    }
  );
  btn.innerHTML = iconSvg('settings', 18);
  wrap.appendChild(btn);

  const menu = el(
    'div',
    isVideo
      ? 'vc-popover vc-interactive absolute right-0 bottom-full z-20 mb-2 grid w-[216px] origin-bottom-right gap-1 rounded-xl border border-white/15 bg-black/85 p-1.5 text-white shadow-lg backdrop-blur-md'
      : 'vc-popover absolute bottom-full left-0 z-20 mb-2 grid w-[216px] origin-bottom-left gap-1 rounded-xl border border-border bg-surface p-1.5 text-text shadow-lg',
    { 'data-vc': 'settings-menu', role: 'menu', hidden: true }
  );

  const radioBtnCls = isVideo
    ? 'cursor-pointer rounded-lg border-0 bg-transparent px-1 py-1.5 text-center text-[11px] font-medium tabular-nums text-white/85 transition-colors duration-150 ease-[var(--ease-out)] hover:bg-white/15 aria-checked:bg-white/25 aria-checked:font-semibold aria-checked:text-white'
    : 'cursor-pointer rounded-lg border-0 bg-transparent px-1 py-1.5 text-center text-[11px] font-medium tabular-nums text-muted transition-colors duration-150 ease-[var(--ease-out)] hover:bg-surface-subtle hover:text-text aria-checked:bg-accent-soft aria-checked:font-semibold aria-checked:text-accent';

  // Speed segmented row
  const speedRow = el('div', 'grid grid-cols-5 gap-0.5', {
    role: 'group',
    'aria-label': '播放倍速',
  });
  for (const rate of PLAYBACK_SPEEDS) {
    const rBtn = el('button', radioBtnCls, {
      type: 'button',
      role: 'menuitemradio',
      'aria-checked': String(rate === 1),
      'data-rate': String(rate),
    });
    rBtn.textContent = `${rate}×`;
    speedRow.appendChild(rBtn);
  }
  menu.appendChild(speedRow);

  const dividerCls = isVideo ? 'my-0.5 h-px bg-white/12' : 'my-0.5 h-px bg-border/80';
  menu.appendChild(el('div', dividerCls, { 'aria-hidden': 'true' }));

  // Source selector
  const sourceHeader = el(
    'div',
    isVideo
      ? 'flex items-center justify-between px-2 pt-0.5 text-[11px] text-white/70'
      : 'flex items-center justify-between px-2 pt-0.5 text-[11px] text-muted'
  );
  const sourceTitle = el('span');
  sourceTitle.textContent = '线路';
  const sourceState = el('span', 'tabular-nums', { 'data-player-source-label': '' });
  sourceState.textContent = '自动';
  sourceHeader.append(sourceTitle, sourceState);
  menu.appendChild(sourceHeader);

  const sourceRow = el('div', 'grid grid-cols-4 gap-0.5', {
    role: 'group',
    'aria-label': '播放线路',
  });
  const sourceOptions = [
    { id: 'auto', label: '自动' },
    ...MEDIA_SOURCES.map((s) => ({ id: s.id, label: s.label })),
  ];
  for (const opt of sourceOptions) {
    const sBtn = el('button', radioBtnCls, {
      type: 'button',
      role: 'menuitemradio',
      'aria-checked': String(opt.id === 'auto'),
      'data-player-source-option': opt.id,
    });
    sBtn.textContent = opt.label;
    sourceRow.appendChild(sBtn);
  }
  menu.appendChild(sourceRow);

  menu.appendChild(el('div', dividerCls, { 'aria-hidden': 'true' }));

  // Auto-next switch
  const autoLabel = el(
    'label',
    isVideo
      ? 'flex h-8 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-xs font-medium text-white/95 select-none transition-colors duration-150 ease-[var(--ease-out)] hover:bg-white/12'
      : 'flex h-8 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-xs font-medium text-text select-none transition-colors duration-150 ease-[var(--ease-out)] hover:bg-surface-subtle'
  );
  const autoText = el('span');
  autoText.textContent = '播完自动下一集';
  const autoInput = el('input', 'peer sr-only', {
    type: 'checkbox',
    'data-player-autonext': '',
  });
  const autoTrack = el(
    'span',
    isVideo
      ? "relative h-4 w-7 shrink-0 rounded-full bg-white/25 transition-colors peer-checked:bg-white/85 peer-checked:after:translate-x-3 peer-checked:after:bg-black/85 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white after:absolute after:top-0.5 after:left-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:shadow-xs after:transition-transform after:content-['']"
      : "relative h-4 w-7 shrink-0 rounded-full bg-border transition-colors peer-checked:bg-accent peer-checked:after:translate-x-3 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:top-0.5 after:left-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:shadow-xs after:transition-transform after:content-['']",
    { 'aria-hidden': 'true' }
  );
  autoLabel.append(autoText, autoInput, autoTrack);
  menu.appendChild(autoLabel);

  const itemCls = isVideo ? 'vc-menu-item-v' : 'vc-menu-item-a';

  if (opts.showModeSwitch) {
    const modeBtn = el('button', itemCls, {
      type: 'button',
      'data-player-mode-toggle': '',
      'data-vc': 'settings-close',
      hidden: Boolean(opts.isMifa),
    });
    modeBtn.innerHTML = iconSvg(opts.modeSwitchIcon || 'headphones', 15);
    const label = el('span');
    label.textContent = opts.modeSwitchLabel || '纯音频模式';
    modeBtn.appendChild(label);
    menu.appendChild(modeBtn);
  }

  if (opts.showTheater) {
    const theaterBtn = el('button', `${itemCls} hidden justify-between lg:flex`, {
      type: 'button',
      'data-player-theater': '',
      'data-vc': 'settings-close',
      'aria-pressed': 'false',
    });
    const left = el('span', 'inline-flex items-center gap-2');
    left.innerHTML = iconSvg('theater', 15);
    const leftText = el('span');
    leftText.textContent = '影院模式';
    left.appendChild(leftText);
    const stateLabel = el('span', 'text-[11px] opacity-70', {
      'data-player-theater-label': '',
    });
    stateLabel.textContent = '关';
    theaterBtn.append(left, stateLabel);
    menu.appendChild(theaterBtn);
  }

  if (opts.downloadUrl) {
    const dlHref = toDownloadUrl(opts.downloadUrl);
    const dl = el('a', itemCls, {
      'data-player-audio-download': '',
      href: opts.isMifa ? undefined : dlHref,
      'data-href': dlHref,
      download: opts.downloadFilename || '',
      hidden: Boolean(opts.isMifa),
    });
    dl.innerHTML = iconSvg('download', 15);
    const label = el('span');
    label.textContent = '下载音频';
    dl.appendChild(label);
    menu.appendChild(dl);
  }

  const scBtn = el('button', `${itemCls} hidden justify-between lg:flex`, {
    type: 'button',
    'data-player-shortcuts': '',
    'data-vc': 'settings-close',
  });
  const scLeft = el('span', 'inline-flex items-center gap-2');
  scLeft.innerHTML = iconSvg('keyboard', 15);
  const scText = el('span');
  scText.textContent = '快捷键';
  scLeft.appendChild(scText);
  const scKbd = el(
    'kbd',
    isVideo
      ? 'rounded bg-white/15 px-1.5 py-0.5 font-sans text-[10px] leading-none text-white/80'
      : 'rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-sans text-[10px] leading-none text-muted'
  );
  scKbd.textContent = '?';
  scBtn.append(scLeft, scKbd);
  menu.appendChild(scBtn);

  if (opts.directLinkHref) {
    const direct = el('a', isVideo ? `${itemCls} text-white/90` : itemCls, {
      'data-player-direct-link': '',
      href: opts.isMifa ? undefined : opts.directLinkHref,
      'data-href': opts.directLinkHref,
      hidden: Boolean(opts.isMifa),
      target: '_blank',
      rel: 'noopener',
    });
    direct.innerHTML = iconSvg('external', 15);
    const label = el('span');
    label.textContent = '打开原链接';
    direct.appendChild(label);
    menu.appendChild(direct);
  }

  wrap.appendChild(menu);
  return wrap;
}
