import catalogData from '../data/catalog.json';
import { SITE } from '../../site.config.mjs';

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

export interface Video {
  id: string;
  title: string;
  path: string;
  catSlug: string;
  seriesSlug: string;
}

export interface Catalog {
  generatedAt: string;
  source: string;
  totalVideos: number;
  totalCategories: number;
  totalSeries: number;
  sections: Section[];
  categories: Category[];
  series: Series[];
  videos: Video[];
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

export function getVideoUrl(video: Video): string {
  return `${SITE.mediaBaseUrl.replace(/\/+$/, '')}/${encodeMediaPath(video.path)}`;
}

export function getCategorySeries(catSlug: string): Series[] {
  const cat = categoryBySlug.get(catSlug);
  if (!cat) return [];
  return cat.seriesSlugs
    .map((slug) => seriesBySlug.get(slug))
    .filter((s): s is Series => Boolean(s));
}

export function getSeriesVideos(seriesSlug: string): Video[] {
  const ser = seriesBySlug.get(seriesSlug);
  if (!ser) return [];
  return ser.videoIds
    .map((id) => videoById.get(id))
    .filter((v): v is Video => Boolean(v));
}

export function getSectionCategories(sectionKey: string): Category[] {
  const sec = sectionByKey.get(sectionKey);
  if (!sec) return [];
  return sec.categorySlugs
    .map((slug) => categoryBySlug.get(slug))
    .filter((c): c is Category => Boolean(c));
}
