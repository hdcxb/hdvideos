# 慧灯视频（hdvideo）

基于 **Astro** 构建的纯静态视频导航与点播备用站（MVP）。

- 不依赖 `fohuifayu.com` 或任何外部 API
- 不复制文稿正文（页脚链接至禅修班主站）
- 视频直连 `https://f.hdcxb.net/jmy/hdjmy/...`
- 分类完全由 `rclone` 扫描存储目录生成，顶层导航顺序参考 `fohuifayu.com`

## 常用命令

```bash
# 安装依赖
pnpm install

# 从 rclone 远端重新扫描并生成 catalog.json 与搜索索引
pnpm sync

# 从已保存的 rclone lsjson 文件离线生成
node scripts/sync-catalog.mjs --from-file ./hdjmy-videos.json

# 本地开发
pnpm dev

# 构建静态站点（输出到 dist/）
pnpm build
```

## 部署（Cloudflare Pages）

- **Framework preset**: Astro
- **Build command**: `pnpm build`
- **Build output directory**: `dist`
- 无需配置 `rclone` 凭证：`src/data/catalog.json` 与 `public/catalog-index.json` 已提交进仓库，CI 直接静态构建即可。

## 主要配置

所有常用开关集中在 `site.config.mjs`：

- `SITE.mediaBaseUrl`：视频直链域名与路径前缀
- `SITE.rcloneRemote`：`rclone` 扫描的远端路径
- `SITE.includeMifa`：是否收录 `密法课程/密法视频`
- `SITE.pageSize`：分组列表每页条数
- `TOP_SECTIONS` / `CATEGORY_PRESETS`：顶栏分区与分类顺序
