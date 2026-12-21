import { catalog, getSectionCategories } from './catalog';
import {
  MEDITATION_CATEGORY_SLUG,
  getMeditationNavItems,
} from './meditation-links';
import { withBase } from './url';

export interface NavSubItemData {
  l: string;
  h: string;
  c: number;
}

export interface NavGroupData {
  k: string;
  l: string;
  h: string;
  i: NavSubItemData[];
}

export interface TopNavGroup {
  k: string;
  l: string;
  h: string;
  hasDropdown: boolean;
  active: boolean;
}

let cachedNavGroups: NavGroupData[] | null = null;

export function getNavGroups(): NavGroupData[] {
  if (cachedNavGroups) return cachedNavGroups;

  const meditationItems = getMeditationNavItems();
  const groups: NavGroupData[] = [];

  for (const sec of catalog.sections) {
    const categories = getSectionCategories(sec.key);
    const singleCat = categories.length === 1 ? categories[0] : null;

    groups.push({
      k: sec.key,
      l: sec.label,
      h: singleCat ? withBase(`c/${singleCat.slug}/`) : withBase(`s/${sec.key}/`),
      i: categories.map((cat) => ({
        l: cat.label,
        h: withBase(`c/${cat.slug}/`),
        c: cat.count,
      })),
    });

    if (sec.key === 'wendao' && meditationItems.length > 0) {
      groups.push({
        k: MEDITATION_CATEGORY_SLUG,
        l: '慧灯禅修课',
        h: withBase(`c/${MEDITATION_CATEGORY_SLUG}/`),
        i: meditationItems.map((item) => ({
          l: item.shortLabel,
          h: item.href,
          c: item.count,
        })),
      });
    }
  }

  cachedNavGroups = groups;
  return groups;
}

function isHrefActive(pathname: string, href: string): boolean {
  const clean = href.replace(/\/$/, '');
  return pathname === clean || pathname.startsWith(href);
}

export function getTopNavGroups(pathname: string): TopNavGroup[] {
  const isSectionActive = (key: string) => isHrefActive(pathname, withBase(`s/${key}/`));
  const isCatActive = (slug: string) => isHrefActive(pathname, withBase(`c/${slug}/`));

  return getNavGroups().map((group) => {
    let active: boolean;
    if (group.k === MEDITATION_CATEGORY_SLUG) {
      active = isCatActive(MEDITATION_CATEGORY_SLUG);
    } else if (group.k === 'jiangtang') {
      const categories = getSectionCategories(group.k);
      active =
        isSectionActive(group.k) ||
        categories.some((c) => c.slug !== MEDITATION_CATEGORY_SLUG && isCatActive(c.slug));
    } else {
      const categories = getSectionCategories(group.k);
      active = isSectionActive(group.k) || categories.some((c) => isCatActive(c.slug));
    }

    return {
      k: group.k,
      l: group.l,
      h: group.h,
      hasDropdown: group.i.length > 1,
      active,
    };
  });
}
