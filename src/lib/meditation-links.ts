import {
  catalog,
  categoryBySlug,
  seriesBySlug,
  getCategorySeries,
  getSeriesVideos,
  type MediaItem,
  type MediaType,
} from './catalog';
import { withBase } from './url';

export const MEDITATION_CATEGORY_SLUG = 'meditation-course';

export interface MeditationNavItem {
  slug: string;
  label: string;
  shortLabel: string;
  count: number;
  href: string;
}

export interface RelatedQaSeries {
  catSlug: string;
  catLabel: string;
  seriesSlug: string;
  seriesLabel: string;
  count: number;
}

export interface RelatedCourseItem {
  id: string;
  title: string;
  catSlug: string;
  catLabel: string;
  seriesSlug: string;
  seriesLabel: string;
  mediaType: MediaType;
  isMifa: boolean;
  isAudiobook: boolean;
}

export interface RelatedCourseGroup {
  items: RelatedCourseItem[];
  primarySeries?: {
    catSlug: string;
    catLabel: string;
    seriesSlug: string;
    seriesLabel: string;
  };
}

interface CourseTargetRule {
  catSlug: string;
  seriesLabel?: string;
  titlePattern: RegExp;
}

interface QaCourseRule {
  qaCatSlug: string;
  qaSeriesLabel: string;
  targets: CourseTargetRule[];
}

const QA_COURSE_RULES: QaCourseRule[] = [
  // 第一册（10 组）
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '三个差别',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^01\s+三个差别/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '三个殊胜',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^02-\d+\s+三殊胜/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '生存的方式和生存的意义',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^03\s+生存的方式和生存的意义/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '佛教徒的生活模式',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^04\s+佛教徒的生活模式/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '如何做一个标准的居士',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^05-\d+\s+如何做标准的居士/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '浅谈因果关系',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^06\s+浅谈因果关系/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '佛法融入生活',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^07-\d+\s+佛法融入生活：行为转为道用/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '佛教的定义',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^08\s+佛教的定义/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '解脱的原理',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^09\s+解脱的原理/ },
    ],
  },
  {
    qaCatSlug: 'qa-b1',
    qaSeriesLabel: '对初学者的教诲',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第一册', titlePattern: /^10\s+麦彭仁波切对初学者的教诲/ },
    ],
  },

  // 第二册（14 组）
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '金刚七句之上师瑜伽',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^01\s+莲花生大师修法/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '为什么现代人越来越没有幸福感',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^02\s+.*我们为什么不幸福/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '如何面对痛苦和幸福',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^03-\d+\s+佛法融入生活：如何面对(痛苦|幸福)/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '戒杀放生的功德',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^04\s+戒杀放生的功德/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '素食的意义',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^05\s+素食的意义/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '四谛',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^10-\d+\s+四谛/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '二谛',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^11\s+二谛/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '十二缘起支',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^12\s+十二缘起支/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '佛教的世界观',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^(13|15)\s+佛教的世界观/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '语加持的修法',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第二册', titlePattern: /^16\s+语加持的修法/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '佛教的物种起源说',
    targets: [
      { catSlug: 'global', seriesLabel: '美国', titlePattern: /佛教的物种起源/ },
      { catSlug: 'audiobooks', seriesLabel: '慧灯禅修课教材二', titlePattern: /佛教的物种起源说/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '梦幻世界',
    targets: [
      { catSlug: 'global', seriesLabel: '美国', titlePattern: /梦幻世界/ },
      { catSlug: 'audiobooks', seriesLabel: '慧灯禅修课教材二', titlePattern: /梦幻的世界/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '关于放生',
    targets: [
      { catSlug: 'audiobooks', seriesLabel: '慧灯禅修课教材二', titlePattern: /关于放生/ },
    ],
  },
  {
    qaCatSlug: 'qa-b2',
    qaSeriesLabel: '受戒行善的殊胜日',
    targets: [
      { catSlug: 'audiobooks', seriesLabel: '慧灯禅修课教材二', titlePattern: /受戒行善的殊胜日/ },
    ],
  },

  // 第三册（8 组）
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '入坐与出坐',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第三册', titlePattern: /^01\s+.*入坐与出坐/ },
    ],
  },
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '人身难得',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第三册', titlePattern: /^02-\d+\s+.*人身难得/ },
    ],
  },
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '寿命无常',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第三册', titlePattern: /^03-\d+\s+.*寿命无常/ },
    ],
  },
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '轮回过患',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第三册', titlePattern: /^04-\d+\s+.*轮回痛苦/ },
    ],
  },
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '因果不虚',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第三册', titlePattern: /^05-\d+\s+.*因果不虚/ },
    ],
  },
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '解脱利益与依止上师',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第三册', titlePattern: /^06-\d+\s+.*(解脱利益|依止上师)/ },
    ],
  },
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '如何学密',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第三册', titlePattern: /^07\s+如何学密/ },
    ],
  },
  {
    qaCatSlug: 'qa-b3',
    qaSeriesLabel: '金刚上师与灌顶',
    targets: [
      { catSlug: 'audiobooks', seriesLabel: '慧灯禅修课教材三', titlePattern: /金刚上师与灌顶/ },
    ],
  },

  // 第四册（6 组）
  {
    qaCatSlug: 'qa-b4',
    qaSeriesLabel: '皈依',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第四册', titlePattern: /^01-\d+\s+.*皈依/ },
    ],
  },
  {
    qaCatSlug: 'qa-b4',
    qaSeriesLabel: '菩提心的修法',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第四册', titlePattern: /^02-\d+\s+.*菩提心/ },
    ],
  },
  {
    qaCatSlug: 'qa-b4',
    qaSeriesLabel: '金刚萨埵修法',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第四册', titlePattern: /^03-\d+\s+.*金刚萨埵/ },
    ],
  },
  {
    qaCatSlug: 'qa-b4',
    qaSeriesLabel: '曼荼罗修法',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第四册', titlePattern: /^04-\d+\s+.*曼荼罗/ },
    ],
  },
  {
    qaCatSlug: 'qa-b4',
    qaSeriesLabel: '上师瑜伽',
    targets: [
      { catSlug: 'meditation-course', seriesLabel: '慧灯禅修课第四册', titlePattern: /^05-\d+\s+.*上师瑜伽/ },
    ],
  },
  {
    qaCatSlug: 'qa-b4',
    qaSeriesLabel: '破瓦法',
    targets: [
      { catSlug: 'mifa-video', titlePattern: /^慧灯禅修课(36|37)\s+破瓦的修法/ },
    ],
  },
];

const qaSeriesByVideoId = new Map<string, RelatedQaSeries>();
const coursesByQaSeriesSlug = new Map<string, RelatedCourseGroup>();

function buildLinkMaps() {
  for (const rule of QA_COURSE_RULES) {
    const qaCat = categoryBySlug.get(rule.qaCatSlug);
    if (!qaCat) continue;
    const qaSeries = getCategorySeries(rule.qaCatSlug).find(
      (s) => s.label === rule.qaSeriesLabel
    );
    if (!qaSeries) continue;

    const qaInfo: RelatedQaSeries = {
      catSlug: qaCat.slug,
      catLabel: qaCat.label,
      seriesSlug: qaSeries.slug,
      seriesLabel: qaSeries.label,
      count: qaSeries.count,
    };

    const matchedItems: RelatedCourseItem[] = [];
    const seenIds = new Set<string>();

    for (const target of rule.targets) {
      const targetCat = categoryBySlug.get(target.catSlug);
      if (!targetCat) continue;
      const candidateSeries = getCategorySeries(target.catSlug).filter((s) =>
        target.seriesLabel ? s.label === target.seriesLabel : true
      );

      for (const ser of candidateSeries) {
        for (const item of getSeriesVideos(ser.slug)) {
          if (!target.titlePattern.test(item.title)) continue;
          if (seenIds.has(item.id)) continue;
          seenIds.add(item.id);

          const isMifa =
            item.catSlug.startsWith('mifa-') ||
            Boolean(item.notice) ||
            Boolean(ser.notice) ||
            Boolean(targetCat.notice);
          const isAudiobook = item.catSlug === 'audiobooks';

          matchedItems.push({
            id: item.id,
            title: item.title,
            catSlug: targetCat.slug,
            catLabel: targetCat.label,
            seriesSlug: ser.slug,
            seriesLabel: ser.label,
            mediaType: item.mediaType,
            isMifa,
            isAudiobook,
          });

          if (!qaSeriesByVideoId.has(item.id)) {
            qaSeriesByVideoId.set(item.id, qaInfo);
          }
        }
      }
    }

    if (matchedItems.length > 0) {
      const first = matchedItems[0];
      const allSameSeries = matchedItems.every(
        (m) => m.seriesSlug === first.seriesSlug
      );
      const primarySource =
        allSameSeries || first.catSlug === MEDITATION_CATEGORY_SLUG
          ? {
              catSlug: first.catSlug,
              catLabel: first.catLabel,
              seriesSlug: first.seriesSlug,
              seriesLabel: first.seriesLabel,
            }
          : undefined;

      coursesByQaSeriesSlug.set(qaSeries.slug, {
        items: matchedItems,
        primarySeries: primarySource,
      });
    }
  }
}

buildLinkMaps();

export function getMeditationNavItems(): MeditationNavItem[] {
  return getCategorySeries(MEDITATION_CATEGORY_SLUG).map((ser) => ({
    slug: ser.slug,
    label: ser.label,
    shortLabel: ser.label.replace(/^慧灯禅修课/, '') || ser.label,
    count: ser.count,
    href: withBase(`c/${MEDITATION_CATEGORY_SLUG}/${ser.slug}/`),
  }));
}

export function getRelatedQaForVideo(videoId: string): RelatedQaSeries | null {
  return qaSeriesByVideoId.get(videoId) ?? null;
}

export function getRelatedCoursesForQaSeries(
  seriesSlug: string
): RelatedCourseGroup | null {
  return coursesByQaSeriesSlug.get(seriesSlug) ?? null;
}

export function getRelatedCoursesForVideo(
  video: MediaItem
): RelatedCourseGroup | null {
  if (!video.catSlug.startsWith('qa-')) return null;
  return getRelatedCoursesForQaSeries(video.seriesSlug);
}

export function getAllQaCoverageStats() {
  const qaSeries = catalog.series.filter((s) => s.catSlug.startsWith('qa-'));
  const unmapped = qaSeries.filter((s) => !coursesByQaSeriesSlug.has(s.slug));
  return {
    totalQaSeries: qaSeries.length,
    mappedQaSeries: qaSeries.length - unmapped.length,
    mappedCourseVideos: qaSeriesByVideoId.size,
    unmapped: unmapped.map((s) => {
      const cat = categoryBySlug.get(s.catSlug);
      const ser = seriesBySlug.get(s.slug);
      return `${cat?.label ?? s.catSlug} / ${ser?.label ?? s.slug}`;
    }),
  };
}
