import { iconSvg } from '../player-icons';
import type { EpisodeQaData, SeriesPayload } from '../series-data';
import { el } from './dom';

function createLeadingMarker(
  isCurrent: boolean,
  index: number,
  showNumbers: boolean
): HTMLElement | null {
  if (isCurrent) {
    const marker = el(
      'span',
      'ep-marker mt-[3px] inline-flex h-3.5 w-4 shrink-0 items-center justify-center text-accent',
      { 'aria-hidden': 'true' }
    );
    marker.innerHTML = iconSvg('play', 12);
    return marker;
  }
  if (showNumbers) {
    const num = el(
      'span',
      'ep-marker w-5 shrink-0 pt-[1px] text-right text-xs tabular-nums text-muted'
    );
    num.textContent = String(index + 1);
    return num;
  }
  return null;
}

export function renderEpisodeList(
  ul: HTMLElement,
  series: SeriesPayload,
  currentId: string,
  base: string
): HTMLAnchorElement | null {
  ul.textContent = '';
  const frag = document.createDocumentFragment();
  let activeEl: HTMLAnchorElement | null = null;

  series.items.forEach((item, i) => {
    const isCurrent = item.i === currentId;
    const li = el('li');
    const a = el('a', isCurrent ? 'ep-item ep-item-active active' : 'ep-item', {
      href: `${base}v/${item.i}`,
      'data-ep-id': item.i,
      'aria-current': isCurrent ? 'true' : undefined,
    });

    const marker = createLeadingMarker(isCurrent, i, series.showNumbers);
    if (marker) a.appendChild(marker);

    const title = el('span', 'min-w-0 flex-1');
    title.textContent = item.t;
    a.appendChild(title);

    if (item.m === 'a' && !series.isPureAudio) {
      const badge = el(
        'span',
        'mt-0.5 shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium leading-none text-accent'
      );
      badge.textContent = '音频';
      a.appendChild(badge);
    }

    if (isCurrent) activeEl = a;
    li.appendChild(a);
    frag.appendChild(li);
  });

  ul.appendChild(frag);
  return activeEl;
}

export function updateEpisodeListHighlight(
  ul: HTMLElement,
  series: SeriesPayload | null,
  targetId: string
): HTMLAnchorElement | null {
  const links = Array.from(ul.querySelectorAll<HTMLAnchorElement>('a[data-ep-id]'));
  const showNumbers = series?.showNumbers ?? false;
  let activeEl: HTMLAnchorElement | null = null;

  links.forEach((link, i) => {
    const isMatch = link.dataset.epId === targetId;
    link.className = isMatch ? 'ep-item ep-item-active active' : 'ep-item';
    if (isMatch) {
      link.setAttribute('aria-current', 'true');
      activeEl = link;
    } else {
      link.removeAttribute('aria-current');
    }

    const oldMarker = link.querySelector('.ep-marker');
    const nextMarker = createLeadingMarker(isMatch, i, showNumbers);
    if (oldMarker && nextMarker) oldMarker.replaceWith(nextMarker);
    else if (oldMarker && !nextMarker) oldMarker.remove();
    else if (!oldMarker && nextMarker) link.insertBefore(nextMarker, link.firstChild);
  });

  return activeEl;
}

export function renderCourseQaBox(
  slot: HTMLElement,
  qa: EpisodeQaData | null,
  base: string
): void {
  if (slot.dataset.qaDynamic !== '1') return;
  slot.textContent = '';
  if (!qa) return;

  const link = el(
    'a',
    'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-3 transition-colors hover:border-accent hover:text-accent',
    { href: `${base}c/${qa.cs}/${qa.ss}/` }
  );
  const left = el('div', 'flex min-w-0 flex-wrap items-center gap-2');
  const tag = el(
    'span',
    'shrink-0 rounded bg-accent-soft px-2 py-0.5 text-[11px] font-medium leading-none text-accent'
  );
  tag.textContent = '禅修课问答';
  const name = el('span', 'min-w-0 text-[0.88rem] font-medium break-words text-text');
  name.textContent = `${qa.cl}《${qa.sl}》`;
  const count = el('span', 'shrink-0 text-xs tabular-nums text-muted');
  count.textContent = `共 ${qa.c} 集`;
  left.append(tag, name, count);

  const action = el('span', 'shrink-0 text-xs font-medium text-accent');
  action.textContent = '查看对应问答 →';

  link.append(left, action);
  slot.appendChild(link);
}
