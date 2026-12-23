export const STORAGE_KEYS = {
  rate: 'hdvideo:rate',
  autoNext: 'hdvideo:autonext',
  recent: 'hdvideo:recent',
  theater: 'hdvideo:theater',
  preferAudio: 'hdvideo:prefer-audio',
  subTimeline: 'hdvideo:sub-timeline',
  subFollow: 'hdvideo:sub-follow',
  posPrefix: 'hdvideo:pos:',
  sourceMode: 'hdvideo:source-mode',
  lastGoodSource: 'hdvideo:source-last',
  sessionGoodSource: 'hdvideo:source-session',
  sourceFailures: 'hdvideo:source-fail',
} as const;

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

export const RECENT_MAX_ITEMS = 8;

export interface ShortcutItem {
  label: string;
  keys: string;
  videoOnly?: boolean;
}

export const SHORTCUT_ITEMS: readonly ShortcutItem[] = [
  { label: '播放 / 暂停', keys: 'Space / K' },
  { label: '快退 / 快进 10 秒', keys: 'J / L' },
  { label: '快退 / 快进 5 秒', keys: '← / →' },
  { label: '调节音量', keys: '↑ / ↓' },
  { label: '播放倍速', keys: '< / >' },
  { label: '静音切换', keys: 'M' },
  { label: '影院模式', keys: 'T', videoOnly: true },
  { label: '全屏切换', keys: 'F', videoOnly: true },
  { label: '按百分比跳转', keys: '0 - 9' },
  { label: '上 / 下一集', keys: 'Shift+P/N' },
];

export const PLAYER_SHELL_CLASSES = [
  'group/shell relative',
  'data-[shell-mode=mifa]:mx-0 data-[shell-mode=mifa]:w-full data-[shell-mode=mifa]:overflow-hidden data-[shell-mode=mifa]:rounded-xl data-[shell-mode=mifa]:border data-[shell-mode=mifa]:border-warn-border data-[shell-mode=mifa]:bg-surface',
  'data-[shell-mode=audio]:mx-0 data-[shell-mode=audio]:w-full data-[shell-mode=audio]:overflow-visible data-[shell-mode=audio]:rounded-xl data-[shell-mode=audio]:border data-[shell-mode=audio]:border-border data-[shell-mode=audio]:bg-surface data-[shell-mode=audio]:p-4 sm:data-[shell-mode=audio]:p-6',
  'data-[shell-mode=video]:-mx-3 data-[shell-mode=video]:aspect-video data-[shell-mode=video]:w-auto data-[shell-mode=video]:overflow-hidden data-[shell-mode=video]:rounded-none data-[shell-mode=video]:bg-black sm:data-[shell-mode=video]:mx-0 sm:data-[shell-mode=video]:w-full sm:data-[shell-mode=video]:rounded-xl',
].join(' ');
