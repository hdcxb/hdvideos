# 项目开发规范

本文件作为本仓库面向所有 AI 编程工具的唯一规范源。

## 工程原则

1. **避免冗余（DRY）**：相同或高度相似的 UI 结构、样式片段、数据转换或业务逻辑（出现 2 处及以上且职责一致时），必须抽离为公共组件（`src/components/`）或共享工具模块（`src/lib/`），禁止复制粘贴维护多份。
2. **高内聚**：单个组件或模块只围绕一个清晰职责组织代码，把自身相关的结构、样式与内部细节封装在一起，对外只暴露简洁、语义化的 Props / 接口。
3. **低耦合**：公共组件只依赖最小必要输入，不硬编码特定页面状态或反向耦合调用方；避免过度抽象，不为一次性差异强行堆砌复杂分支。
4. **同步清理**：抽离复用后，及时清理调用方不再使用的导入、样式或死代码。

## 代码组织与单文件规模规范（300 行原则）

1. **单文件行数上限（300 行）**：
   - 所有**新建的代码文件**（`.ts` / `.js` / `.mjs` / `.astro` / `.css`）原则上不得超过 **300 行**（ESLint 已按忽略空行与注释口径开启 `max-lines` 硬拦截）。
   - 单个函数建议控制在 **80 行以内**；逻辑复杂时按职责拆分子函数或独立模块。
2. **存量超标文件冻结增长**：
   - 严禁向已超过 300 行的存量文件继续追加新的业务功能或工具方法。
   - 新增扩展逻辑必须独立建小而精的子模块并按需导入；后续改动相关区域时顺手拆分。
   - 当前冻结清单（ESLint 暂降级为 `warn`；`.css` 由文档约束冻结）：
     - `scripts/sync-catalog.mjs`
     - `src/lib/media-controls.ts`
     - `src/lib/meditation-links.ts`
     - `src/styles/global.css`
3. **Astro 脚本外置**：
   - `.astro` 文件专注服务端数据准备与模板结构。
   - 复杂客户端交互（超过约 80 行或涉及多块状态管理）一律抽离到 `src/lib/` 下的独立 `.ts` 模块，页面内只保留极简调用入口。
4. **模块化与数据分离**：
   - 避免创建“大而全”的垃圾桶式 util 文件，关联性强的功能按领域独立建文件或子目录。
   - 静态映射表、规则数据与业务逻辑分离，避免混写在同一个大文件中。

## 目录与配置/常量约定

- **`site.config.mjs`**：站点信息、媒体域名、分区与分类预设的唯一配置源（`scripts/` 与 `src/` 共用），禁止在组件或业务代码中硬编码媒体域名。
- **`src/constants/`**：前端业务常量与静态映射配置，按领域分文件（例如 `player.ts`）。
- **`src/components/`**：公共 UI 组件（例如 `Breadcrumb.astro`、`CategoryGrid.astro`、`PlayerSidePanel.astro`）。
- **`src/lib/`**：公共数据、URL、播放器及交互模块（复杂子系统按子目录组织，例如 `src/lib/player/`）。
- **自动生成数据**：`src/data/` 与 `public/catalog-index.json` 由同步脚本生成，不计入 300 行限制，禁止手工编辑。

## UI 与样式规范

1. **语义化主题 Token**：
   - 颜色统一使用 `src/styles/global.css` 定义的 CSS 变量 / Tailwind 语义类（如 `bg-bg`、`bg-surface`、`bg-surface-subtle`、`border-border`、`text-text`、`text-muted`、`text-accent`、`bg-accent-soft`、`bg-warn-bg`、`border-warn-border`、`text-warn-text`），确保浅色与深色模式表现一致。
   - 禁止随意硬编码十六进制色值。
2. **统一温润圆角体系**：
   - 微元素 / 徽章：`rounded` / `rounded-md`
   - 按钮 / 列表项 / 常规控件：`rounded-lg`
   - 卡片 / 弹窗 / 主容器：`rounded-xl`
   - 正圆元素、胶囊浮条与进度条：`rounded-full`
   - 禁止随意写死大像素自定义圆角（如 `rounded-[14px]`、`rounded-2xl`、`rounded-3xl`）。

## 验证要求

- 改动代码后运行 `pnpm lint` 与 `pnpm build` 验证（Windows PowerShell 禁止运行 `pnpm.ps1` 时，改用 `pnpm.cmd`）。
