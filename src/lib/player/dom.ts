import { SHORTCUT_ITEMS } from '../../constants/player';
import { iconSvg, type PlayerIconName } from '../player-icons';

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  attrs?: Record<string, string | boolean | undefined>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === false) continue;
      node.setAttribute(k, v === true ? '' : v);
    }
  }
  return node;
}

export function iconSpan(name: PlayerIconName, size: number, className = ''): HTMLSpanElement {
  const span = el('span', className);
  span.innerHTML = iconSvg(name, size);
  return span;
}

export function applyNavLinkAttrs(a: HTMLAnchorElement, href?: string): void {
  if (href) {
    a.setAttribute('href', href);
  } else {
    a.setAttribute('aria-disabled', 'true');
    a.setAttribute('tabindex', '-1');
  }
}

export function createShortcutDialog(isVideo: boolean): HTMLDialogElement {
  const dialog = el(
    'dialog',
    'vc-dialog m-auto w-[min(420px,calc(100vw-32px))] rounded-xl border border-border bg-surface/95 p-5 text-text shadow-2xl backdrop-blur-md',
    { id: 'shortcut-dialog', 'aria-labelledby': 'shortcut-dialog-title' }
  );

  const top = el('div', 'mb-4 flex items-center justify-between gap-2');
  const title = el('h2', 'm-0 text-[0.98rem] font-semibold text-text', {
    id: 'shortcut-dialog-title',
  });
  title.textContent = '快捷键';

  const closeBtn = el(
    'button',
    'vc-btn vc-btn-audio-ghost inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-muted focus-visible:outline-2 focus-visible:outline-accent',
    { type: 'button', id: 'shortcut-close-btn', 'aria-label': '关闭' }
  );
  closeBtn.innerHTML = iconSvg('close', 16);
  top.append(title, closeBtn);

  const dl = el('dl', 'm-0 grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs');
  for (const item of SHORTCUT_ITEMS) {
    if (item.videoOnly && !isVideo) continue;
    const row = el('div', 'flex items-center justify-between gap-2');
    const dt = el('dt', 'text-muted');
    dt.textContent = item.label;
    const dd = el('dd', 'm-0 shrink-0');
    const kbd = el('kbd', 'vc-kbd');
    kbd.textContent = item.keys;
    dd.appendChild(kbd);
    row.append(dt, dd);
    dl.appendChild(row);
  }

  const hint = el('p', 'mt-4 mb-0 border-t border-border/70 pt-3 text-center text-[11px] text-muted');
  const qKbd = el('kbd', 'vc-kbd mx-0.5 text-[10px]');
  qKbd.textContent = '?';
  hint.append('按 ', qKbd, ' 随时打开或关闭此面板');

  dialog.append(top, dl, hint);
  return dialog;
}
