# 项目交接文档（HANDOFF）

## 1. 背景与 MVP 边界

本项目是 `https://fohuifayu.com/index.php` 的**纯视频备用站 MVP**，配合现有文档站 `hdcx`（`https://huidengchanxiu.net`）使用：

- **包含**：按目录层级生成的视频分类、分组导航、标题列表（含筛选与分页）、全站标题搜索、独立播放页（原生直链播放器、倍速、自动连播、断点续播、上一集/下一集、本组选集）。
- **不包含（MVP 刻意省略）**：封面图、简介、观看次数、日期/讲师、用户账号、后端数据库、文稿复制、旧站 Joomla URL 兼容。

## 2. 数据流与目录结构

```text
hdf:/hdcx01/jmy/hdjmy  (rclone 远端)
        │
        ▼ pnpm sync  (scripts/sync-catalog.mjs)
  ├── src/data/catalog.json      # 构建时读取：分类、分组、视频（共 2,002 条）
  └── public/catalog-index.json  # 搜索页运行时按需拉取的精简数组索引
        │
        ▼ pnpm build (Astro static)
      dist/
        ├── index.html                  # 首页：搜索 + 分区卡片
        ├── search/index.html           # 全站关键词搜索
        ├── c/<category>/index.html     # 分类页（多分组显示分组卡，单分组直接列出视频）
        ├── c/<category>/<series>/index.html # 分组页（左侧切分组 + 右侧筛选与分页列表）
        └── v/<id>/index.html           # 播放页（直链播放 + 选集 + 续播/倍速/连播）
```

视频直链已在 `2026-12-20` 实测 `https://f.hdcxb.net/jmy/hdjmy/...` 返回：
- `HTTP/1.1 200 OK`
- `Accept-Ranges: bytes`（支持拖动进度条）
- `Content-Type: video/mp4`（Cloudflare 缓存 Backblaze B2）

## 3. URL 与 ID 规则

- 分类 slug 由 `site.config.mjs` 的 `CATEGORY_PRESETS` 显式指定（新目录自动生成 `cat-<6位hash>`）。
- 分组 slug 为 `s-<sha1(dir2/seriesDir).slice(0,6)>`。
- 视频 ID 为 `sha1(relPath).slice(0,8)`，同一路径重跑 `pnpm sync` 不会变动，分享链接稳定。
- 排序使用 `Intl.Collator('zh-CN', { numeric: true })`，保证 `01/02/10` 和 `第1期/第2期/第10期` 按自然顺序排列。

## 4. 注意事项

1. **密法课程提示**：`密法课程/密法视频` 下存在 `其他_本课需要正式的灌顶方可听受。犯盗法罪后果严重，因果自负！` 目录。`scripts/sync-catalog.mjs` 会保留该提示并在分类/分组/播放页顶部展示提醒条；如需暂时下线整个栏目，把 `site.config.mjs` 的 `includeMifa` 设为 `false` 后重跑 `pnpm sync` 即可。
2. **Windows PowerShell 执行 pnpm**：若系统禁止运行 `pnpm.ps1`，请改用 `pnpm.cmd`（例如 `pnpm.cmd sync`、`pnpm.cmd build`）。
3. **新增其他网盘目录**：当前只扫描 `hdf:/hdcx01/jmy/hdjmy`。如果后续要把顶层其他目录（如 `001-入行论释`、`007-大圆满前行广释`、`慧灯禅修课` 等）也并入，只需把 `SITE.rcloneRemote` 与 `SITE.mediaBaseUrl` 上移到 `hdf:/hdcx01/jmy` / `https://f.hdcxb.net/jmy`，并在 `scripts/sync-catalog.mjs` 里加目录白名单与 `CATEGORY_PRESETS` 即可。

## 5. 后续可选迭代（MVP 之后）

- **关联 `hdcx` 文稿链接**：在 `catalog.json` 生成脚本中给匹配到的课程加上可选字段 `docUrl`（指向 `https://huidengchanxiu.net/books/...` 或 `/refs/...`），播放页显示“查看对应文稿”。
- **最近观看记录**：基于已有的 `localStorage` 进度键，在首页增加“继续观看”小条。
- **自定义域名与部署**：推送到独立 Git 仓库后，接入 Cloudflare Pages，绑定子域名（例如 `video.hdcxb.net`）。
