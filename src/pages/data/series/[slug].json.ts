import type { APIRoute, GetStaticPaths } from 'astro';
import { SITE } from '../../../../site.config.mjs';
import {
  catalog,
  categoryBySlug,
  getSeriesVideos,
  type Series,
} from '../../../lib/catalog';
import { getRelatedQaForVideo } from '../../../lib/meditation-links';
import type { SeriesEpisodeData, SeriesPayload } from '../../../lib/series-data';

export const getStaticPaths: GetStaticPaths = () => {
  return catalog.series.map((ser) => ({
    params: { slug: ser.slug },
    props: { series: ser },
  }));
};

const hasLeadingNum = (t: string) => /^\d{1,3}[\s._-]/.test(t);

export const GET: APIRoute = ({ props }) => {
  const series = (props as { series: Series }).series;
  const category = categoryBySlug.get(series.catSlug)!;
  const siblings = getSeriesVideos(series.slug);
  const isPureAudio =
    category.slug === 'audiobooks' || category.slug === 'mifa-audiobook';
  const showNumbers = !siblings.some((item) => hasLeadingNum(item.title));
  const isSeriesMifa =
    category.slug.startsWith('mifa-') ||
    Boolean(series.notice) ||
    Boolean(category.notice);

  const items: SeriesEpisodeData[] = siblings.map((item) => {
    const m: SeriesEpisodeData['m'] =
      item.mediaType === 'audio' ? 'a' : item.mediaType === 'pdf' ? 'p' : 'v';
    const ep: SeriesEpisodeData = {
      i: item.id,
      t: item.title,
      m,
      p: item.path,
    };
    if (item.mediaBase) ep.mb = item.mediaBase;
    if (m === 'v' && item.audioPath) ep.ap = item.audioPath;
    if (m === 'v' && item.subtitlePath) ep.sp = item.subtitlePath;
    if (item.notice) ep.n = item.notice;
    if (typeof item.size === 'number' && item.size > 0) ep.z = item.size;
    const qa = getRelatedQaForVideo(item.id);
    if (qa) {
      ep.qa = {
        cs: qa.catSlug,
        cl: qa.catLabel,
        ss: qa.seriesSlug,
        sl: qa.seriesLabel,
        c: qa.count,
      };
    }
    return ep;
  });

  const payload: SeriesPayload = {
    b: SITE.mediaBaseUrl.replace(/\/+$/, ''),
    slug: series.slug,
    label: series.label,
    catSlug: category.slug,
    catLabel: category.label,
    isRoot: series.isRoot,
    isPureAudio,
    showNumbers,
    isSeriesMifa,
    items,
  };

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
