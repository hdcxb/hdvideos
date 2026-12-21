import catalogData from '../data/catalog.json';
import { SITE } from '../../site.config.mjs';

export type MediaType = 'video' | 'audio' | 'pdf';

export interface Section {
  key: string;
  label: string;
  desc: string;
  count: number;
  categorySlugs: string[];
}

export interface Category {
  slug: string;
  section: string;
  label: string;
  dir: string;
  notice: string | null;
  seriesSlugs: string[];
  count: number;
}

export interface Series {
  slug: string;
  catSlug: string;
  label: string;
  dir: string;
  isRoot: boolean;
  notice: string | null;
  videoIds: string[];
  count: number;
}

export interface MediaItem {
  id: string;
  title: string;
  path: string;
  catSlug: string;
  seriesSlug: string;
  mediaType: MediaType;
  mediaBase?: string;
  audioPath?: string;
  subtitlePath?: string;
  size?: number;
  notice?: string;
}

export type Video = MediaItem;

export interface Catalog {
  generatedAt: string;
  source: string;
  totalItems: number;
  totalVideos: number;
  totalAudios: number;
  totalPdfs: number;
  totalWithAudio: number;
  totalWithSubtitle: number;
  totalCategories: number;
  totalSeries: number;
  sections: Section[];
  categories: Category[];
  series: Series[];
  videos: MediaItem[];
}

export interface MediaCounts {
  total: number;
  video: number;
  audio: number;
  pdf: number;
}

export const catalog = catalogData as Catalog;

export const categoryBySlug = new Map(catalog.categories.map((c) => [c.slug, c]));
export const seriesBySlug = new Map(catalog.series.map((s) => [s.slug, s]));
export const videoById = new Map(catalog.videos.map((v) => [v.id, v]));
export const sectionByKey = new Map(catalog.sections.map((s) => [s.key, s]));

export function encodeMediaPath(relPath: string): string {
  return relPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function getMediaUrl(relPath: string): string {
  return `${SITE.mediaBaseUrl.replace(/\/+$/, '')}/${encodeMediaPath(relPath)}`;
}

export function getVideoUrl(video: MediaItem): string {
  const rawBase = (video.mediaBase || SITE.mediaBaseUrl).replace(/\/+$/, '');
  const u = new URL(rawBase);
  const safeBasePath = u.pathname
    .split('/')
    .map((seg) => {
      if (!seg) return '';
      try {
        return encodeURIComponent(decodeURIComponent(seg));
      } catch {
        return encodeURIComponent(seg);
      }
    })
    .join('/')
    .replace(/\/+$/, '');
  return `${u.origin}${safeBasePath}/${encodeMediaPath(video.path)}`;
}

export function formatFileSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getCategorySeries(catSlug: string): Series[] {
  const cat = categoryBySlug.get(catSlug);
  if (!cat) return [];
  return cat.seriesSlugs
    .map((slug) => seriesBySlug.get(slug))
    .filter((s): s is Series => Boolean(s));
}

export function getSeriesVideos(seriesSlug: string): MediaItem[] {
  const ser = seriesBySlug.get(seriesSlug);
  if (!ser) return [];
  return ser.videoIds
    .map((id) => videoById.get(id))
    .filter((v): v is MediaItem => Boolean(v));
}

export function getSectionCategories(sectionKey: string): Category[] {
  const sec = sectionByKey.get(sectionKey);
  if (!sec) return [];
  return sec.categorySlugs
    .map((slug) => categoryBySlug.get(slug))
    .filter((c): c is Category => Boolean(c));
}

export function getCategoryItems(catSlug: string): MediaItem[] {
  return getCategorySeries(catSlug).flatMap((s) => getSeriesVideos(s.slug));
}

export function getSectionItems(sectionKey: string): MediaItem[] {
  return getSectionCategories(sectionKey).flatMap((c) => getCategoryItems(c.slug));
}

export function countMediaTypes(items: MediaItem[]): MediaCounts {
  let video = 0;
  let audio = 0;
  let pdf = 0;
  for (const item of items) {
    if (item.mediaType === 'audio') audio++;
    else if (item.mediaType === 'pdf') pdf++;
    else video++;
  }
  return { total: items.length, video, audio, pdf };
}

export function formatCountLabel(input: MediaItem[] | MediaCounts, compact = false): string {
  const counts = Array.isArray(input) ? countMediaTypes(input) : input;
  if (counts.total === 0) return '0 项';
  if (counts.pdf === counts.total) return `${counts.total} 本电子书`;
  if (counts.audio === counts.total) return `${counts.total} 个音频`;
  if (counts.video === counts.total) return `${counts.total} 个视频`;
  if (counts.video > 0 && counts.audio > 0 && counts.pdf === 0) {
    return compact
      ? `${counts.total} 集`
      : `${counts.total} 集（含 ${counts.audio} 音频）`;
  }
  return `${counts.total} 项`;
}
