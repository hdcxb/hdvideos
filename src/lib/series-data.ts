import { buildMediaUrl } from './url';

export interface EpisodeQaData {
  cs: string;
  cl: string;
  ss: string;
  sl: string;
  c: number;
}

export interface SeriesEpisodeData {
  i: string;
  t: string;
  m: 'v' | 'a' | 'p';
  p: string;
  mb?: string;
  ap?: string;
  sp?: string;
  n?: string;
  z?: number;
  qa?: EpisodeQaData;
}

export interface SeriesPayload {
  b: string;
  slug: string;
  label: string;
  catSlug: string;
  catLabel: string;
  isRoot: boolean;
  isPureAudio: boolean;
  showNumbers: boolean;
  isSeriesMifa: boolean;
  items: SeriesEpisodeData[];
}

export function resolveEpisodeUrls(
  payload: SeriesPayload,
  ep: SeriesEpisodeData
): { mediaUrl: string; audioUrl: string; subtitleUrl: string } {
  const mediaUrl = buildMediaUrl(ep.mb || payload.b, ep.p);
  const audioUrl = ep.ap ? buildMediaUrl(payload.b, ep.ap) : '';
  const subtitleUrl = ep.sp ? buildMediaUrl(payload.b, ep.sp) : '';
  return { mediaUrl, audioUrl, subtitleUrl };
}
