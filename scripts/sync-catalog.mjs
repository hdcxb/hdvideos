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

function parseArgs(argv) {
  const args = { fromFile: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--from-file' && argv[i + 1]) {
      args.fromFile = argv[++i];
    }
  }
  return args;
}

function loadRawEntries(fromFile) {
  if (fromFile) {
    const raw = fs.readFileSync(path.resolve(fromFile), 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  }
  const includes = SITE.videoExts.flatMap((ext) => ['--include', `*${ext}`]);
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
    { maxBuffer: 64 * 1024 * 1024 }
  );
  return JSON.parse(buf.toString('utf8'));
}

const extPattern = new RegExp(
  `(${SITE.videoExts.map((ext) => ext.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`,
  'i'
);

function stripExt(name) {
  return name.replace(extPattern, '');
}

function main() {
  const { fromFile } = parseArgs(process.argv.slice(2));
  console.log(fromFile ? `读取本地清单: ${fromFile}` : `扫描远端目录: ${SITE.rcloneRemote}`);

  const rawEntries = loadRawEntries(fromFile);
  const presetByDir = new Map(CATEGORY_PRESETS.map((p) => [p.dir, p]));
  const presetOrder = new Map(CATEGORY_PRESETS.map((p, i) => [p.slug, i]));
  const sectionOrder = new Map(TOP_SECTIONS.map((s, i) => [s.key, i]));

  const allowedExts = new Set(SITE.videoExts.map((e) => e.toLowerCase()));

  const categoriesMap = new Map();
  const seriesMap = new Map();
  const videos = [];
  const usedIds = new Set();

  let skipped = 0;
  for (const entry of rawEntries) {
    const relPath = String(entry.Path || '').replaceAll('\\', '/').replace(/^\/+/, '');
    if (!relPath) continue;
    const parts = relPath.split('/');
    if (parts.some((p) => p === '.DS_Store' || p.startsWith('._'))) {
      skipped++;
      continue;
    }
    const ext = path.extname(parts[parts.length - 1]).toLowerCase();
    if (!allowedExts.has(ext)) {
      skipped++;
      continue;
    }
    if (!SITE.includeMifa && parts[0] === '密法课程') {
      skipped++;
      continue;
    }

    // 至少 2 层目录时按前 2 层归为分类；更深层级把第 3 层归为系列/分组
    const dir2 = parts.length >= 3 ? `${parts[0]}/${parts[1]}` : parts[0];
    const preset = presetByDir.get(dir2);

    const catSlug = preset ? preset.slug : `cat-${shortHash(dir2, 6)}`;
    const catLabel = preset ? preset.label : (parts[1] || parts[0]);
    const sectionKey = preset
      ? preset.section
      : parts[0] === '慧灯问道'
        ? 'wendao'
        : parts[0] === '禅修问答'
          ? 'chanxiu-qa'
          : parts[0] === '密法课程'
            ? 'mifa'
            : 'jiangtang';

    // 系列/分组：4 层及以上取中间目录，3 层（直接在分类下）归为“全部”
    const seriesDir = parts.length >= 4 ? parts.slice(2, -1).join('/') : '';
    const seriesLabel = seriesDir || catLabel;
    const seriesKey = `${dir2}/${seriesDir || '__root__'}`;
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
        dir: seriesDir || dir2,
        isRoot: !seriesDir,
        notice: /需要.*灌顶|已得受.*灌顶|盗法/.test(seriesLabel)
          ? '目录提示：本组课程注明了听受条件，请按目录说明确认后再观看。'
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

    const fileName = parts[parts.length - 1];
    const title = stripExt(fileName);

    videos.push({
      id,
      title,
      path: relPath,
      catSlug,
      seriesSlug,
    });
    ser.videoIds.push(id);
    ser.count++;
    cat.count++;
  }

  // 视频在各系列内按自然数字顺序排序
  const videoById = new Map(videos.map((v) => [v.id, v]));
  for (const ser of seriesMap.values()) {
    ser.videoIds.sort((a, b) => collator.compare(videoById.get(a).title, videoById.get(b).title));
  }

  // 分类按 sectionOrder → presetOrder → 名称排序
  const categories = [...categoriesMap.values()].sort((a, b) => {
    const secDiff = (sectionOrder.get(a.section) ?? 99) - (sectionOrder.get(b.section) ?? 99);
    if (secDiff !== 0) return secDiff;
    const pa = presetOrder.get(a.slug) ?? 999;
    const pb = presetOrder.get(b.slug) ?? 999;
    if (pa !== pb) return pa - pb;
    return collator.compare(a.label, b.label);
  });
  const catOrder = new Map(categories.map((c, i) => [c.slug, i]));

  // 系列先按所属分类顺序排序，再按根组优先、名称自然排序（保证严格弱序）
  const series = [...seriesMap.values()].sort((a, b) => {
    const catDiff = (catOrder.get(a.catSlug) ?? 999) - (catOrder.get(b.catSlug) ?? 999);
    if (catDiff !== 0) return catDiff;
    if (a.isRoot !== b.isRoot) return a.isRoot ? -1 : 1;
    return collator.compare(a.label, b.label);
  });
  for (const cat of categoriesMap.values()) {
    cat.seriesSlugs.sort((a, b) => {
      const sa = seriesMap.get(a);
      const sb = seriesMap.get(b);
      if (sa.isRoot !== sb.isRoot) return sa.isRoot ? -1 : 1;
      return collator.compare(sa.label, sb.label);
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

  // 让 videos 顺序与分类/系列/集数完全一致
  const orderedVideos = [];
  for (const cat of categories) {
    for (const sSlug of cat.seriesSlugs) {
      const ser = seriesMap.get(sSlug);
      for (const vid of ser.videoIds) {
        orderedVideos.push(videoById.get(vid));
      }
    }
  }

  const catalog = {
    generatedAt: new Date().toISOString(),
    source: SITE.rcloneRemote,
    totalVideos: orderedVideos.length,
    totalCategories: categories.length,
    totalSeries: series.length,
    sections,
    categories,
    series,
    videos: orderedVideos,
  };

  fs.mkdirSync(path.join(ROOT, 'src/data'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'public'), { recursive: true });

  fs.writeFileSync(
    path.join(ROOT, 'src/data/catalog.json'),
    JSON.stringify(catalog, null, 2),
    'utf8'
  );

  // 搜索专用精简索引：[id, title, catLabel, seriesLabel, catSlug, seriesSlug]
  const searchIndex = orderedVideos.map((v) => {
    const cat = categoriesMap.get(v.catSlug);
    const ser = seriesMap.get(v.seriesSlug);
    return [v.id, v.title, cat.label, ser.label, v.catSlug, v.seriesSlug];
  });
  fs.writeFileSync(
    path.join(ROOT, 'public/catalog-index.json'),
    JSON.stringify(searchIndex),
    'utf8'
  );

  // 检测同名重复视频并告警
  const titleCounts = new Map();
  for (const v of orderedVideos) {
    titleCounts.set(v.title, (titleCounts.get(v.title) || 0) + 1);
  }
  const dupTitles = [...titleCounts.entries()].filter(([, count]) => count > 1);
  if (dupTitles.length > 0) {
    console.warn(`注意: 检测到 ${dupTitles.length} 组同名重复视频`);
  }

  console.log(
    `同步完成: ${orderedVideos.length} 个视频, ${categories.length} 个分类, ${series.length} 个分组 (跳过 ${skipped} 项)`
  );
}

main();
