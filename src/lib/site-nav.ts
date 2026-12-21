import { normalizeBase } from './url';

interface NavSubItemData {
  l: string;
  h: string;
  c: number;
}

interface NavGroupData {
  k: string;
  l: string;
  h: string;
  i: NavSubItemData[];
}

function isHrefActive(pathname: string, href: string): boolean {
  const clean = href.replace(/\/$/, '');
  return pathname === clean || pathname.startsWith(href);
}

function createSearchIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute(
    'class',
    'pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted'
  );
  const circle = document.createElementNS(ns, 'circle');
  circle.setAttribute('cx', '11');
  circle.setAttribute('cy', '11');
  circle.setAttribute('r', '7');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'm20 20-3.5-3.5');
  svg.appendChild(circle);
  svg.appendChild(path);
  return svg;
}

export function initSiteNav(): void {
  const base = normalizeBase(document.documentElement.dataset.base || '/');
  const toggle = document.getElementById('mobile-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const backdrop = document.getElementById('mobile-backdrop');
  const iconOpen = document.getElementById('menu-icon-open');
  const iconClose = document.getElementById('menu-icon-close');
  const navGroupEls = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-group]'));
  const dropdownContainers = Array.from(
    document.querySelectorAll<HTMLElement>('[data-nav-dropdown]')
  );

  let navPromise: Promise<NavGroupData[]> | null = null;
  let navData: NavGroupData[] | null = null;
  let dropdownsMounted = false;
  let drawerFormMounted = false;
  let drawerGroupsMounted = false;
  let drawerGroupsHost: HTMLDivElement | null = null;

  function fetchNav(): Promise<NavGroupData[]> {
    if (navData) return Promise.resolve(navData);
    if (!navPromise) {
      navPromise = fetch(`${base}data/nav.json`, { credentials: 'same-origin' })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json() as Promise<NavGroupData[]>;
        })
        .then((data) => {
          navData = data;
          mountDropdowns(data);
          if (drawerGroupsHost) mountDrawerGroups(data);
          return data;
        })
        .catch((err) => {
          navPromise = null;
          throw err;
        });
    }
    return navPromise;
  }

  function mountDropdowns(groups: NavGroupData[]): void {
    if (dropdownsMounted || !dropdownContainers.length) return;
    dropdownsMounted = true;
    const byKey = new Map(groups.map((g) => [g.k, g]));
    const pathname = location.pathname;

    for (const container of dropdownContainers) {
      const key = container.dataset.navDropdown || '';
      const group = byKey.get(key);
      if (!group || group.i.length <= 1) continue;

      const card = document.createElement('div');
      card.className =
        'grid min-w-[200px] gap-0.5 rounded-xl border border-border bg-surface p-1.5 shadow-lg';

      for (const item of group.i) {
        const a = document.createElement('a');
        a.className = isHrefActive(pathname, item.h)
          ? 'nav-drop-item nav-drop-item-active'
          : 'nav-drop-item';
        a.href = item.h;

        const label = document.createElement('span');
        label.textContent = item.l;
        const count = document.createElement('span');
        count.className = 'text-xs tabular-nums text-muted';
        count.textContent = String(item.c);

        a.appendChild(label);
        a.appendChild(count);
        card.appendChild(a);
      }

      container.textContent = '';
      container.appendChild(card);
    }
  }

  function ensureDrawerSkeleton(): void {
    if (!drawer || drawerFormMounted) return;
    drawerFormMounted = true;

    const form = document.createElement('form');
    form.action = `${base}search/`;
    form.method = 'get';
    form.className = 'mb-4 flex items-center gap-2';

    const inputWrap = document.createElement('div');
    inputWrap.className = 'relative min-w-0 flex-1';
    inputWrap.appendChild(createSearchIcon());

    const input = document.createElement('input');
    input.type = 'search';
    input.name = 'q';
    input.placeholder = '搜索视频、音频或电子书';
    input.setAttribute('aria-label', '搜索全站');
    input.className =
      'h-10 w-full rounded-lg border border-border bg-bg pr-3 pl-9 text-sm text-text placeholder:text-muted focus:border-accent focus:outline-2 focus:outline-accent/25';
    inputWrap.appendChild(input);

    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className =
      'inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover';
    submit.textContent = '搜索';

    form.appendChild(inputWrap);
    form.appendChild(submit);
    drawer.appendChild(form);

    drawerGroupsHost = document.createElement('div');
    drawerGroupsHost.className = 'grid gap-4';
    drawer.appendChild(drawerGroupsHost);
  }

  function mountDrawerGroups(groups: NavGroupData[]): void {
    if (!drawerGroupsHost || drawerGroupsMounted) return;
    drawerGroupsMounted = true;
    const pathname = location.pathname;
    const frag = document.createDocumentFragment();

    for (const group of groups) {
      const section = document.createElement('div');

      const heading = document.createElement('a');
      heading.className =
        'mb-2 inline-block text-xs font-semibold tracking-wide text-muted transition-colors hover:text-accent';
      heading.href = group.h;
      heading.textContent = group.l;
      section.appendChild(heading);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 gap-2';

      for (const item of group.i) {
        const a = document.createElement('a');
        a.className = isHrefActive(pathname, item.h)
          ? 'nav-drawer-item nav-drawer-item-active'
          : 'nav-drawer-item';
        a.href = item.h;

        const label = document.createElement('span');
        label.className = 'truncate';
        label.textContent = item.l;

        const count = document.createElement('span');
        count.className = 'shrink-0 text-xs tabular-nums text-muted';
        count.textContent = String(item.c);

        a.appendChild(label);
        a.appendChild(count);
        grid.appendChild(a);
      }

      section.appendChild(grid);
      frag.appendChild(section);
    }

    drawerGroupsHost.textContent = '';
    drawerGroupsHost.appendChild(frag);
  }

  function ensureNavLoaded(): void {
    void fetchNav().catch(() => {});
  }

  function setDrawerOpen(open: boolean): void {
    if (!toggle || !drawer || !backdrop) return;
    if (open) {
      ensureDrawerSkeleton();
      if (navData) mountDrawerGroups(navData);
      else ensureNavLoaded();
    }
    drawer.hidden = !open;
    backdrop.hidden = !open;
    if (iconOpen) iconOpen.toggleAttribute('hidden', open);
    if (iconClose) iconClose.toggleAttribute('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    document.body.style.overflow = open ? 'hidden' : '';
  }

  for (const el of navGroupEls) {
    el.addEventListener('pointerenter', ensureNavLoaded, { once: true });
    el.addEventListener('focusin', ensureNavLoaded, { once: true });
  }

  if (toggle && drawer && backdrop) {
    toggle.addEventListener('pointerenter', ensureNavLoaded, { once: true });
    toggle.addEventListener('click', () => {
      setDrawerOpen(drawer.hidden);
    });
    backdrop.addEventListener('click', () => setDrawerOpen(false));
  }

  const idleWin = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof idleWin.requestIdleCallback === 'function') {
    idleWin.requestIdleCallback(ensureNavLoaded, { timeout: 1500 });
  } else {
    window.setTimeout(ensureNavLoaded, 1500);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setDrawerOpen(false);
      return;
    }
    // Global "/" shortcut to jump to or focus search
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const el = e.target as HTMLElement | null;
      if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) {
        return;
      }
      const searchBox = document.getElementById('search-box') as HTMLInputElement | null;
      if (searchBox) {
        e.preventDefault();
        searchBox.focus();
        searchBox.select();
      } else {
        e.preventDefault();
        location.href = `${base}search/`;
      }
    }
  });
}
