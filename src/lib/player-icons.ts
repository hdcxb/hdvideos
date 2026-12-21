export type PlayerIconName =
  | 'play'
  | 'pause'
  | 'vol-on'
  | 'vol-off'
  | 'fs-enter'
  | 'fs-exit'
  | 'seek-back'
  | 'seek-fwd'
  | 'prev'
  | 'next'
  | 'settings'
  | 'headphones'
  | 'video'
  | 'theater'
  | 'external'
  | 'download'
  | 'keyboard'
  | 'close';

const PLAY_PATH =
  '<path d="M 6.4 17.4 C 5.9 14.0 5.9 10.0 6.4 6.6 C 6.65 4.9 8.3 3.9 9.8 4.6 C 13.0 6.1 16.2 8.3 18.6 9.9 C 20.1 10.9 20.1 13.1 18.6 14.1 C 16.2 15.7 13.0 17.9 9.8 19.4 C 8.3 20.1 6.65 19.1 6.4 17.4 Z"/>';

const SEEK_FWD_PATHS =
  '<path d="M 2.7 16.5 C 2.3 13.8 2.3 10.2 2.7 7.5 C 2.95 6.0 4.2 5.3 5.3 6.0 C 7.5 7.2 9.4 8.9 10.9 10.3 C 12.0 11.1 12.0 12.9 10.9 13.7 C 9.4 15.1 7.5 16.8 5.3 18.0 C 4.2 18.7 2.95 18.0 2.7 16.5 Z"/>' +
  '<path d="M 12.6 16.5 C 12.2 13.8 12.2 10.2 12.6 7.5 C 12.85 6.0 14.1 5.3 15.2 6.0 C 17.4 7.2 19.3 8.9 20.8 10.3 C 21.9 11.1 21.9 12.9 20.8 13.7 C 19.3 15.1 17.4 16.8 15.2 18.0 C 14.1 18.7 12.85 18.0 12.6 16.5 Z"/>';

const ICONS: Record<PlayerIconName, { fill: boolean; body: string }> = {
  play: { fill: true, body: PLAY_PATH },
  pause: {
    fill: true,
    body:
      '<rect x="5.6" y="4.7" width="4.6" height="14.6" rx="2.1"/>' +
      '<rect x="13.8" y="4.7" width="4.6" height="14.6" rx="2.1"/>',
  },
  'seek-fwd': { fill: true, body: SEEK_FWD_PATHS },
  'seek-back': {
    fill: true,
    body: `<g transform="translate(24 0) scale(-1 1)">${SEEK_FWD_PATHS}</g>`,
  },
  prev: {
    fill: true,
    body:
      '<rect x="4.5" y="5" width="2.4" height="14" rx="1.2"/>' +
      '<path d="M18.6 17.1c.4-3.1.4-7.1 0-10.2-.2-1.4-1.6-2.2-2.9-1.6-2.8 1.3-5.6 3.2-7.6 4.6-1.3.9-1.3 2.9 0 3.8 2 1.4 4.8 3.3 7.6 4.6 1.3.6 2.7-.2 2.9-1.6Z"/>',
  },
  next: {
    fill: true,
    body:
      '<path d="M5.4 17.1c-.4-3.1-.4-7.1 0-10.2.2-1.4 1.6-2.2 2.9-1.6 2.8 1.3 5.6 3.2 7.6 4.6 1.3.9 1.3 2.9 0 3.8-2 1.4-4.8 3.3-7.6 4.6-1.3.6-2.7-.2-2.9-1.6Z"/>' +
      '<rect x="17.1" y="5" width="2.4" height="14" rx="1.2"/>',
  },
  'vol-on': {
    fill: false,
    body:
      '<path d="M11 5 6.5 9H3.8A1.3 1.3 0 0 0 2.5 10.3v3.4A1.3 1.3 0 0 0 3.8 15h2.7L11 19a.7.7 0 0 0 1.2-.5V5.5A.7.7 0 0 0 11 5Z" fill="currentColor" stroke="none"/>' +
      '<path d="M15.8 9.2a4.3 4.3 0 0 1 0 5.6"/>' +
      '<path d="M18.6 6.8a7.8 7.8 0 0 1 0 10.4"/>',
  },
  'vol-off': {
    fill: false,
    body:
      '<path d="M11 5 6.5 9H3.8A1.3 1.3 0 0 0 2.5 10.3v3.4A1.3 1.3 0 0 0 3.8 15h2.7L11 19a.7.7 0 0 0 1.2-.5V5.5A.7.7 0 0 0 11 5Z" fill="currentColor" stroke="none"/>' +
      '<path d="m16 9.5 5 5"/><path d="m21 9.5-5 5"/>',
  },
  'fs-enter': {
    fill: false,
    body:
      '<path d="M4 9V6a2 2 0 0 1 2-2h3"/><path d="M15 4h3a2 2 0 0 1 2 2v3"/>' +
      '<path d="M20 15v3a2 2 0 0 1-2 2h-3"/><path d="M9 20H6a2 2 0 0 1-2-2v-3"/>',
  },
  'fs-exit': {
    fill: false,
    body:
      '<path d="M9 4v3a2 2 0 0 1-2 2H4"/><path d="M20 9h-3a2 2 0 0 1-2-2V4"/>' +
      '<path d="M15 20v-3a2 2 0 0 1 2-2h3"/><path d="M4 15h3a2 2 0 0 1 2 2v3"/>',
  },
  settings: {
    fill: false,
    body:
      '<circle cx="12" cy="12" r="3.1"/>' +
      '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 .92-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51.92H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  },
  headphones: {
    fill: false,
    body:
      '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/>' +
      '<path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/>' +
      '<path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  },
  video: {
    fill: false,
    body:
      '<rect x="2.5" y="6" width="13.5" height="12" rx="2.2"/>' +
      '<path d="m16 10 5-2.8v9.6L16 14"/>',
  },
  theater: {
    fill: false,
    body: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/>',
  },
  external: {
    fill: false,
    body:
      '<path d="M14 5h5v5"/><path d="M10 14 19 5"/>' +
      '<path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>',
  },
  download: {
    fill: false,
    body:
      '<path d="M12 4v11"/><path d="m7.5 11.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  },
  keyboard: {
    fill: false,
    body:
      '<rect x="2.5" y="5.5" width="19" height="13" rx="2.2"/>' +
      '<path d="M6.5 9.5h.01M10 9.5h.01M13.5 9.5h.01M17 9.5h.01"/>' +
      '<path d="M6.5 12.5h.01M10 12.5h.01M13.5 12.5h.01M17 12.5h.01"/>' +
      '<path d="M8 15.5h8"/>',
  },
  close: {
    fill: false,
    body: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  },
};

export function iconSvg(name: PlayerIconName, size = 18, className = ''): string {
  const def = ICONS[name];
  const cls = className ? ` class="${className}"` : '';
  if (def.fill) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"${cls}>${def.body}</svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${cls}>${def.body}</svg>`;
}
