import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, TOP_SECTIONS, CATEGORY_PRESETS } from '../site.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
const shortHash = (str, len = 8) => createHash('sha1').update(str).digest('hex').slice(0, len);

const CN_NUM_MAP = {
  一: '01',
  壹: '01',
  二: '02',
  贰: '02',
  三: '03',
  叁: '03',
  四: '04',
  肆: '04',
  五: '05',
  伍: '05',
  六: '06',
  陆: '06',
  七: '07',
  柒: '07',
  八: '08',
  捌: '08',
  九: '09',
  玖: '09',
  十: '10',
  拾: '10',
  十一: '11',
  十二: '12',
  十三: '13',
  十四: '14',
  十五: '15',
};

function toChineseNumericSortKey(str) {
  return String(str || '')
    .replace(/[《》「」『』]/g, '')
    .replace(/(慧灯之光)[-\s—_]*/g, '$1')
    .replace(
      /(第|教材|慧灯之光)(十五|十四|十三|十二|十一|十|拾|一|壹|二|贰|三|叁|四|肆|五|伍|六|陆|七|柒|八|捌|九|玖)(?=册|集|季|卷|$|[^\u4e00-\u9fa5])/g,
      (_, prefix, num) => `${prefix}${CN_NUM_MAP[num] || num}`
    )
    .replace(
      /(十五|十四|十三|十二|十一)(?=册|集|季|卷)/g,
      (num) => CN_NUM_MAP[num] || num
    );
}

function compareLabel(a, b) {
  const diff = collator.compare(toChineseNumericSortKey(a), toChineseNumericSortKey(b));
  return diff !== 0 ? diff : collator.compare(a, b);
}

function parseArgs(argv) {
  const args = { fromFile: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--from-file' && argv[i + 1]) {
      args.fromFile = argv[++i];
    }
  }
  return args;
}

const ALL_EXTS = [
  ...SITE.videoExts,
  ...SITE.audioExts,
  ...SITE.ebookExts,
  ...SITE.subtitleExts,
];

function loadRawEntries(fromFile) {
  if (fromFile) {
    const raw = fs.readFileSync(path.resolve(fromFile), 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  }
  const includes = ALL_EXTS.flatMap((ext) => ['--include', `*${ext}`]);
  const buf = execFileSync(
    'rclone',
    [
      'lsjson',
      SITE.rcloneRemote,
      '--recursive',
      '--files-only',
      ...includes,
      '--ignore-case',
      '--no-modtime',
      '--no-mimetype',
    ],
    { maxBuffer: 128 * 1024 * 1024 }
  );
  return JSON.parse(buf.toString('utf8'));
}

function stripAnyExt(name) {
  return name.replace(/\.[^.]+$/, '');
}

function normTitle(name) {
  return stripAnyExt(name)
    .trim()
    .replace(/^\d+([-_.、]\d+)?\s*/, '')
    .replace(/[（）()【】[\]\s\-_·、，,：:《》？?！!]/g, '')
    .toLowerCase();
}

function splitMifaItemTitle(rawTitle) {
  const m = rawTitle.match(/^(.*?)_([^_]*(?:灌顶|盗法)[^_]*)$/);
  if (!m) return { title: rawTitle, notice: null };
  let title = m[1].trim();
  const notice = m[2].trim();
  // 处理类似 "密宗概要_密宗概要" 的重复标题
  const parts = title.split('_').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 2 && parts[0] === parts[1]) {
    title = parts[0];
  }
  return { title: title || rawTitle, notice: notice || null };
}

function getCourseBucketDir(relPath) {
  const parts = relPath.split('/');
  if (parts[0] === '课程视频' || parts[0] === '课程音频') {
    const dir = path.posix.dirname(parts.slice(1).join('/'));
    return `课程/${dir}`;
  }
  if (parts[0] === '密法课程' && (parts[1] === '密法视频' || parts[1] === '密法音频')) {
    const dir = path.posix.dirname(parts.slice(2).join('/'));
    return `密法/${dir}`;
  }
  return null;
}

function loadHealthyEbooksMap(fromFile) {
  const map = new Map();
  if (fromFile || !SITE.ebookHealthyRemote || !SITE.ebookHealthyBaseUrl) {
    return map;
  }
  try {
    console.log(`扫描完好电子书源: ${SITE.ebookHealthyRemote}`);
    const buf = execFileSync(
      'rclone',
      [
        'lsjson',
        SITE.ebookHealthyRemote,
        '--recursive',
        '--files-only',
        '--include',
        '*.pdf',
        '--ignore-case',
        '--no-modtime',
        '--no-mimetype',
      ],
      { maxBuffer: 16 * 1024 * 1024 }
    );
    const list = JSON.parse(buf.toString('utf8'));
    for (const raw of list) {
      const relPath = String(raw.Path || '').replaceAll('\\', '/').replace(/^\/+/, '');
      if (!relPath) continue;
      const baseName = stripAnyExt(path.posix.basename(relPath)).trim();
      if (!baseName) continue;
      const size = typeof raw.Size === 'number' && Number.isFinite(raw.Size) ? raw.Size : undefined;
      map.set(baseName, { relPath, size, mediaBase: SITE.ebookHealthyBaseUrl });
    }
    console.log(`匹配到完好电子书副本: ${map.size} 本`);
  } catch (err) {
    console.warn('扫描完好电子书源失败，回退使用主目录 PDF:', err?.message || err);
  }
  return map;
}

function main() {
  const { fromFile } = parseArgs(process.argv.slice(2));
  console.log(fromFile ? `读取本地清单: ${fromFile}` : `扫描远端目录: ${SITE.rcloneRemote}`);

  const rawEntries = loadRawEntries(fromFile);
  const healthyEbooks = loadHealthyEbooksMap(fromFile);
  const presetByDir = new Map(CATEGORY_PRESETS.map((p) => [p.dir, p]));
  const presetOrder = new Map(CATEGORY_PRESETS.map((p, i) => [p.slug, i]));
  const sectionOrder = new Map(TOP_SECTIONS.map((s, i) => [s.key, i]));

  const videoExts = new Set(SITE.videoExts.map((e) => e.toLowerCase()));
  const audioExts = new Set(SITE.audioExts.map((e) => e.toLowerCase()));
  const ebookExts = new Set(SITE.ebookExts.map((e) => e.toLowerCase()));
  const subtitleExts = new Set(SITE.subtitleExts.map((e) => e.toLowerCase()));

  // 第一遍：分类收集视频、课程音频、其他音频、电子书、字幕
  const srtByStem = new Map();
  const videoEntries = [];
  const courseAudioEntries = [];
  const courseAudioIndex = new Map(); // bucketDir -> Map<normTitle, entry[]>
  const otherAudioEntries = [];
  const ebookEntries = [];

  let skipped = 0;

  for (const raw of rawEntries) {
    const relPath = String(raw.Path || '').replaceAll('\\', '/').replace(/^\/+/, '');
    if (!relPath) continue;
    const parts = relPath.split('/');
    if (parts.some((p) => p === '.DS_Store' || p.startsWith('._'))) {
      skipped++;
      continue;
    }
    if (!SITE.includeMifa && parts[0] === '密法课程') {
      skipped++;
      continue;
    }

    const fileName = parts[parts.length - 1];
    const ext = path.extname(fileName).toLowerCase();
    const size = typeof raw.Size === 'number' && Number.isFinite(raw.Size) ? raw.Size : undefined;
    const item = { relPath, parts, fileName, ext, size };

    if (subtitleExts.has(ext)) {
      const stem = relPath.slice(0, relPath.length - ext.length);
      srtByStem.set(stem, relPath);
      continue;
    }

    if (videoExts.has(ext)) {
      videoEntries.push(item);
      continue;
    }

    if (audioExts.has(ext)) {
      const isCourseAudio =
        parts[0] === '课程音频' || (parts[0] === '密法课程' && parts[1] === '密法音频');
      if (isCourseAudio) {
        courseAudioEntries.push(item);
        const bucketDir = getCourseBucketDir(relPath);
        if (bucketDir) {
          const norm = normTitle(fileName);
          if (!courseAudioIndex.has(bucketDir)) courseAudioIndex.set(bucketDir, new Map());
          const normMap = courseAudioIndex.get(bucketDir);
          if (!normMap.has(norm)) normMap.set(norm, []);
          normMap.get(norm).push(item);
        }
      } else if (
        parts[0] === '电子书有声书' ||
        (parts[0] === '密法课程' && parts[1] === '密法有声书') ||
        parts[0] === '课程视频'
      ) {
        otherAudioEntries.push(item);
      } else {
        skipped++;
      }
      continue;
    }

    if (ebookExts.has(ext)) {
      if (parts[0] === '电子书有声书') {
        ebookEntries.push(item);
      } else {
        skipped++;
      }
      continue;
    }

    skipped++;
  }

  const categoriesMap = new Map();
  const seriesMap = new Map();
  const items = [];
  const usedIds = new Set();

  function inferSection(dir2, parts) {
    if (dir2.startsWith('资料下载/')) return 'downloads';
    if (parts[0] === '慧灯问道') return 'wendao';
    if (parts[0] === '禅修问答') return 'chanxiu-qa';
    if (parts[0] === '密法课程') return 'jiangtang';
    return 'jiangtang';
  }

  function addItem({
    relPath,
    title,
    mediaType,
    mediaBase,
    dir2,
    seriesDir,
    fallbackCatLabel,
    fallbackSectionParts,
    audioPath,
    subtitlePath,
    size,
    notice,
  }) {
    const preset = presetByDir.get(dir2);
    const catSlug = preset ? preset.slug : `cat-${shortHash(dir2, 6)}`;
    const catLabel = preset ? preset.label : fallbackCatLabel || dir2;
    const sectionKey = preset ? preset.section : inferSection(dir2, fallbackSectionParts);

    const effectiveSeriesDir = preset?.flattenSeries ? '' : seriesDir || '';
    const seriesLabel = effectiveSeriesDir || catLabel;
    const seriesKey = `${dir2}/${effectiveSeriesDir || '__root__'}`;
    const seriesSlug = `s-${shortHash(seriesKey, 6)}`;

    if (!categoriesMap.has(catSlug)) {
      categoriesMap.set(catSlug, {
        slug: catSlug,
        section: sectionKey,
        label: catLabel,
        dir: dir2,
        notice: preset?.notice || null,
        seriesSlugs: [],
        count: 0,
      });
    }
    const cat = categoriesMap.get(catSlug);

    if (!seriesMap.has(seriesSlug)) {
      seriesMap.set(seriesSlug, {
        slug: seriesSlug,
        catSlug,
        label: seriesLabel,
        dir: effectiveSeriesDir || dir2,
        isRoot: !effectiveSeriesDir,
        notice: /需要.*灌顶|已得受.*灌顶|盗法/.test(seriesLabel)
          ? '目录提示：本组课程注明了听受条件，请按目录说明确认后再观看或收听。'
          : null,
        videoIds: [],
        count: 0,
      });
      cat.seriesSlugs.push(seriesSlug);
    }
    const ser = seriesMap.get(seriesSlug);

    let id = shortHash(relPath, 8);
    if (usedIds.has(id)) {
      id = shortHash(relPath, 12);
    }
    usedIds.add(id);

    const entry = {
      id,
      title,
      path: relPath,
      catSlug,
      seriesSlug,
      mediaType,
    };
    if (audioPath) entry.audioPath = audioPath;
    if (subtitlePath) entry.subtitlePath = subtitlePath;
    if (mediaBase) entry.mediaBase = mediaBase;
    if (typeof size === 'number' && size > 0) entry.size = size;
    if (notice) entry.notice = notice;

    items.push(entry);
    ser.videoIds.push(id);
    ser.count++;
    cat.count++;
  }

  // 1) 视频条目：同时挂载同名 SRT 与同目录同课 MP3
  const coveredAudioKeys = new Set();
  for (const v of videoEntries) {
    const { relPath, parts, fileName, ext } = v;
    const stem = relPath.slice(0, relPath.length - ext.length);
    const subtitlePath = srtByStem.get(stem);

    let audioPath;
    const bucketDir = getCourseBucketDir(relPath);
    if (bucketDir) {
      const norm = normTitle(fileName);
      const candidates = courseAudioIndex.get(bucketDir)?.get(norm);
      if (candidates && candidates.length > 0) {
        const videoStemName = stripAnyExt(fileName).trim();
        const exact = candidates.find((c) => stripAnyExt(c.fileName).trim() === videoStemName);
        audioPath = (exact || candidates[0]).relPath;
        coveredAudioKeys.add(`${bucketDir}::${norm}`);
      }
    }

    const dir2 = parts.length >= 3 ? `${parts[0]}/${parts[1]}` : parts[0];
    const seriesDir = parts.length >= 4 ? parts.slice(2, -1).join('/') : '';
    addItem({
      relPath,
      title: stripAnyExt(fileName),
      mediaType: 'video',
      dir2,
      seriesDir,
      fallbackCatLabel: parts[1] || parts[0],
      fallbackSectionParts: parts,
      audioPath,
      subtitlePath,
    });
  }

  // 2) 课程音频/密法音频中未被同目录视频覆盖的纯音频（方案 A：并入对应课程分类与分组）
  const emittedUnmatchedAudioKeys = new Set();
  // 先按文件名有前导数字优先、其次按路径自然排序，确保去重时保留更规范的那条
  const sortedCourseAudios = [...courseAudioEntries].sort((a, b) => {
    const aNum = /^\d/.test(a.fileName) ? 0 : 1;
    const bNum = /^\d/.test(b.fileName) ? 0 : 1;
    if (aNum !== bNum) return aNum - bNum;
    return compareLabel(a.relPath, b.relPath);
  });

  for (const a of sortedCourseAudios) {
    const { relPath, parts, fileName } = a;
    const bucketDir = getCourseBucketDir(relPath);
    const norm = normTitle(fileName);
    const key = bucketDir ? `${bucketDir}::${norm}` : null;
    if (key && coveredAudioKeys.has(key)) continue;
    if (key && emittedUnmatchedAudioKeys.has(key)) {
      skipped++;
      continue;
    }
    if (key) emittedUnmatchedAudioKeys.add(key);

    let dir2;
    let seriesDir;
    let fallbackCatLabel;
    if (parts[0] === '课程音频') {
      dir2 = `课程视频/${parts[1]}`;
      seriesDir = parts.length >= 4 ? parts.slice(2, -1).join('/') : '';
      fallbackCatLabel = parts[1];
    } else {
      // 密法课程/密法音频/<series>/...
      dir2 = '密法课程/密法视频';
      seriesDir = parts.length >= 4 ? parts.slice(2, -1).join('/') : '';
      fallbackCatLabel = '密法音视频';
    }

    addItem({
      relPath,
      title: stripAnyExt(fileName),
      mediaType: 'audio',
      dir2,
      seriesDir,
      fallbackCatLabel,
      fallbackSectionParts: parts,
    });
  }

  // 3) 其他音频：电子书有声书、密法有声书、混在课程视频里的 MP3
  for (const a of otherAudioEntries) {
    const { relPath, parts, fileName } = a;
    const rawTitle = stripAnyExt(fileName);

    if (parts[0] === '电子书有声书') {
      const dir2 = '资料下载/有声书';
      const seriesDir = parts.length >= 4 ? parts.slice(2, -1).join('/') : parts[1];
      addItem({
        relPath,
        title: rawTitle,
        mediaType: 'audio',
        dir2,
        seriesDir,
        fallbackCatLabel: '有声书',
        fallbackSectionParts: parts,
      });
    } else if (parts[0] === '密法课程' && parts[1] === '密法有声书') {
      const { title, notice } = splitMifaItemTitle(rawTitle);
      const dir2 = '密法课程/密法有声书';
      const seriesDir = parts.length >= 4 ? parts.slice(2, -1).join('/') : '';
      addItem({
        relPath,
        title,
        mediaType: 'audio',
        dir2,
        seriesDir,
        fallbackCatLabel: '密法有声书',
        fallbackSectionParts: parts,
        notice,
      });
    } else {
      // 课程视频/.../*.mp3（例如 35 缘起性空的要义35.mp3）
      const dir2 = parts.length >= 3 ? `${parts[0]}/${parts[1]}` : parts[0];
      const seriesDir = parts.length >= 4 ? parts.slice(2, -1).join('/') : '';
      addItem({
        relPath,
        title: rawTitle,
        mediaType: 'audio',
        dir2,
        seriesDir,
        fallbackCatLabel: parts[1] || parts[0],
        fallbackSectionParts: parts,
      });
    }
  }

  // 4) 电子书（PDF）：优先使用 jmy/电子书有声书 完好副本，统一归入 资料下载/电子书 并按系列分组
  let healthyUsed = 0;
  for (const e of ebookEntries) {
    const { relPath, parts, fileName, size } = e;
    const title = stripAnyExt(fileName);
    const healthy = healthyEbooks.get(title.trim());
    if (healthy) healthyUsed++;
    addItem({
      relPath: healthy ? healthy.relPath : relPath,
      title,
      mediaType: 'pdf',
      mediaBase: healthy ? healthy.mediaBase : undefined,
      dir2: '资料下载/电子书',
      seriesDir: parts[1] || '',
      fallbackCatLabel: '电子书',
      fallbackSectionParts: parts,
      size: healthy?.size ?? size,
    });
  }
  if (healthyUsed > 0) {
    console.log(`已将 ${healthyUsed} 本电子书切换至完好源 (${SITE.ebookHealthyBaseUrl})`);
  }

  // 条目在各系列内按自然 + 中文数字顺序排序
  const itemById = new Map(items.map((v) => [v.id, v]));
  for (const ser of seriesMap.values()) {
    ser.videoIds.sort((a, b) => compareLabel(itemById.get(a).title, itemById.get(b).title));
  }

  // 分类按 sectionOrder → presetOrder → 名称排序
  const categories = [...categoriesMap.values()].sort((a, b) => {
    const secDiff = (sectionOrder.get(a.section) ?? 99) - (sectionOrder.get(b.section) ?? 99);
    if (secDiff !== 0) return secDiff;
    const pa = presetOrder.get(a.slug) ?? 999;
    const pb = presetOrder.get(b.slug) ?? 999;
    if (pa !== pb) return pa - pb;
    return compareLabel(a.label, b.label);
  });
  const catOrder = new Map(categories.map((c, i) => [c.slug, i]));

  // 系列先按所属分类顺序排序，再按根组优先、名称自然 + 中文数字排序
  const series = [...seriesMap.values()].sort((a, b) => {
    const catDiff = (catOrder.get(a.catSlug) ?? 999) - (catOrder.get(b.catSlug) ?? 999);
    if (catDiff !== 0) return catDiff;
    if (a.isRoot !== b.isRoot) return a.isRoot ? -1 : 1;
    return compareLabel(a.label, b.label);
  });
  for (const cat of categoriesMap.values()) {
    cat.seriesSlugs.sort((a, b) => {
      const sa = seriesMap.get(a);
      const sb = seriesMap.get(b);
      if (sa.isRoot !== sb.isRoot) return sa.isRoot ? -1 : 1;
      return compareLabel(sa.label, sb.label);
    });
  }

  // 生成仅含实际存在分类的分区列表
  const sections = TOP_SECTIONS.map((sec) => {
    const cats = categories.filter((c) => c.section === sec.key);
    return {
      key: sec.key,
      label: sec.label,
      desc: sec.desc,
      count: cats.reduce((sum, c) => sum + c.count, 0),
      categorySlugs: cats.map((c) => c.slug),
    };
  }).filter((s) => s.count > 0);

  // 让 items 顺序与分类/系列/集数完全一致
  const orderedItems = [];
  for (const cat of categories) {
    for (const sSlug of cat.seriesSlugs) {
      const ser = seriesMap.get(sSlug);
      for (const vid of ser.videoIds) {
        orderedItems.push(itemById.get(vid));
      }
    }
  }

  const totalVideos = orderedItems.filter((i) => i.mediaType === 'video').length;
  const totalAudios = orderedItems.filter((i) => i.mediaType === 'audio').length;
  const totalPdfs = orderedItems.filter((i) => i.mediaType === 'pdf').length;
  const totalWithAudio = orderedItems.filter((i) => Boolean(i.audioPath)).length;
  const totalWithSubtitle = orderedItems.filter((i) => Boolean(i.subtitlePath)).length;

  const catalog = {
    generatedAt: new Date().toISOString(),
    source: SITE.rcloneRemote,
    totalItems: orderedItems.length,
    totalVideos,
    totalAudios,
    totalPdfs,
    totalWithAudio,
    totalWithSubtitle,
    totalCategories: categories.length,
    totalSeries: series.length,
    sections,
    categories,
    series,
    videos: orderedItems,
  };

  fs.mkdirSync(path.join(ROOT, 'src/data'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'public'), { recursive: true });

  fs.writeFileSync(
    path.join(ROOT, 'src/data/catalog.json'),
    JSON.stringify(catalog, null, 2),
    'utf8'
  );

  // 搜索专用精简索引：[id, title, catLabel, seriesLabel, catSlug, seriesSlug, mediaType]
  const searchIndex = orderedItems.map((v) => {
    const cat = categoriesMap.get(v.catSlug);
    const ser = seriesMap.get(v.seriesSlug);
    return [v.id, v.title, cat.label, ser.label, v.catSlug, v.seriesSlug, v.mediaType];
  });
  fs.writeFileSync(
    path.join(ROOT, 'public/catalog-index.json'),
    JSON.stringify(searchIndex),
    'utf8'
  );

  console.log(
    `同步完成: 共 ${orderedItems.length} 项 (${totalVideos} 视频, ${totalAudios} 音频, ${totalPdfs} 电子书), ` +
      `${totalWithAudio} 视频可切纯音频, ${totalWithSubtitle} 视频带字幕, ` +
      `${categories.length} 个分类, ${series.length} 个分组 (跳过 ${skipped} 项)`
  );
}

main();
