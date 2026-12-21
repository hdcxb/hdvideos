export interface SubtitleCue {
  index: number;
  start: number;
  end: number;
  startTime: string;
  text: string;
}

export function parseTime(timeString: string): number {
  const parts = timeString.trim().split(':');
  if (parts.length !== 3) return NaN;
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  const seconds = parseFloat(parts[2].replace(',', '.'));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) {
    return NaN;
  }
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatSrtTime(timeString: string): string {
  const [time] = timeString.split(/[,.]/);
  return (time || '').replace(/^00:/, '');
}

function normalizeSrtTime(value: string): string {
  return value.trim().split(/\s+/)[0].replace('.', ',');
}

export function parseSRT(content: string): SubtitleCue[] {
  if (!content?.trim()) return [];

  const normalized = content.replace(/^\uFEFF/, '').replace(/\r/g, '');
  const lines = normalized.split('\n');
  const result: SubtitleCue[] = [];
  let i = 0;
  let cueIndex = 1;

  while (i < lines.length) {
    let line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    if (/^\d+$/.test(line) && i + 1 < lines.length && lines[i + 1].includes('-->')) {
      i += 1;
      line = lines[i].trim();
    }

    if (!line.includes('-->')) {
      i += 1;
      continue;
    }

    const [startRaw, endRaw] = line.split('-->').map((x) => x.trim());
    i += 1;

    const textLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== '') {
      textLines.push(lines[i]);
      i += 1;
    }

    const text = textLines.join('\n').trim();
    const startTime = normalizeSrtTime(startRaw || '');
    const endTime = normalizeSrtTime(endRaw || '');
    const start = parseTime(startTime);
    const end = parseTime(endTime);

    if (startTime && endTime && text && Number.isFinite(start) && Number.isFinite(end)) {
      result.push({
        index: cueIndex,
        start,
        end,
        startTime,
        text,
      });
      cueIndex += 1;
    }
  }

  return result;
}

/** 二分查找当前播放时间所在句；两条之间极短停顿（<= 0.35s）保留上一句高亮避免闪烁 */
export function findCueIndex(cues: SubtitleCue[], time: number): number {
  if (!cues.length || time < cues[0].start) return -1;
  let lo = 0;
  let hi = cues.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cues[mid].start <= time) lo = mid;
    else hi = mid - 1;
  }
  const cue = cues[lo];
  if (time <= cue.end + 0.35) return lo;
  return -1;
}
