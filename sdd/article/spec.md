# 📝 文章管理 · Spec

> 项目：`elpis-demo`（配套框架 `elpis`）
> 版本：v1.2
> 日期：2026-12-03
> 状态：✅ v1.1 已实施（AC-01 ~ AC-07 通过）；🟡 v1.2 候选见 §7（OPT-01 / OPT-02 待评审，OPT-03 未开始）

## 1. 目标

在 Dashboard 里新增一套「编程知识文章」管理面板：

1. 新板块 `model/content/`，项目 `article`，菜单「文章管理」；
2. 列表与增删改查全走 PostgreSQL，不用 mock；
3. 在本地 `blogdb` 新建 `article` 表，字段一次建齐并预留扩展；
4. 正文用 Markdown，编辑入口由自定义组件承载。

## 2. 非目标

- 不做分类 / 标签 / 评论 / 版本管理的 UI，字段只留位；
- 不做前台博客渲染，不迁移 `post` 表数据；
- 不做作者切换与权限，`author_id` 取当前登录用户；
- 不改 `auth` / `business` / `course`，不改 `elpis` 框架。

## 3. 契约

### 3.1 板块与项目

```text
model/content/
├─ model.js
└─ project/article.js
```

- modelKey = `content`，projectKey = `article`，均由目录名生成，无注册表；
- 入口：`/view/dashboard/schema?project_key=article&key=article`（`homePage` 写 `/schema?...`，项目列表拼 `/view/dashboard` 打开）；
- `model.js` 与至少一个 `project/*.js` 必须同时存在，否则项目列表无卡片。

### 3.2 表

新表 `article`，DDL 见 [plan.md](./plan.md) §2：

| 组 | 列 |
|---|---|
| 本期使用 | `id` `title` `content` `status` `author_id` `published_at` `created_at` `updated_at` |
| 预留 | `slug` `summary` `category` `tags` `version` `content_format` |
| 不建 | 评论、分类树、版本历史（将来单独建表） |

- 不碰 `post` 表；建表方式与 Prisma 风险见 plan §3；
- 查询参数化，统一走 `DatabaseProvider.query()`；列全 snake_case。

### 3.3 API

| 方法 | 路径 |
|---|---|
| GET | `/api/project/article/list` |
| GET | `/api/project/article` |
| POST | `/api/project/article` |
| PUT | `/api/project/article` |
| DELETE | `/api/project/article` |

- 成功 `{ success: true, data, metadata }`，列表 `metadata = { total, page, size }`；
- 错误码：`442` 参数、`446` 缺 project_key、`401` 未登录、`50000` 服务端异常；
- `project_key` 仅做归属校验，表不设 project 维度。

### 3.4 页面

- 列表：`moduleType: 'schema'`，`api: '/api/project/article'`；
- 筛选：`title`（input）、`status`（select，`-1` 为全部）、`created_at`（dateRange）；框架 `schema-search-bar` 收集子组件有缺陷（BASE-03），业务侧用 `app/pages/widgets/schema-search-bar/` 的包装组件补注册，**不改框架**；
- 新建 / 编辑：`markdown` comType（经 `$businessFormItemConfig` 注册）；
- 编辑器不可用时降级 `moduleType: 'custom'` 整页，列表仍用 schema。

## 4. 禁止

- 改 `elpis` 框架源码；改 `post` 表；把连接串 / 密码写进文档或日志；动 `auth` / `business` / `course`。

## 5. 验收

- **AC-01 建表**：`npm run db:init` 幂等；`article` 14 列 + 3 个显式索引；`post` 不变；
- **AC-02 板块**：项目列表出现「内容管理 → 编程知识文章」，可进入文章列表；
- **AC-03 列表**：分页、标题模糊、状态、时间区间生效，数据来自 `blogdb`；
- **AC-04 CRUD**：新增 / 编辑 / 删除落库，刷新保持；空标题 `442`；
- **AC-05 正文**：Markdown 写入并回显；表格不显示正文列；
- **AC-06 安全**：匿名访问跳登录页、API `401`；日志无连接串、无正文全文；
- **AC-07 回归**：`business` / `course` 与商品 CRUD 不受影响；`npm run build:modules` 通过。

## 6. 完成定义

1. AC-01 ~ AC-07 通过，证据进 `checklist.md`；
2. 实际改动与 [plan.md](./plan.md) §4 一致，未碰 §4 禁止项；
3. `sdd/README.md` 表格状态更新。

## 7. 迭代优化项（v1.2 候选）

> 本节是候选池，不构成已验收的 v1.1 契约；状态：🟡 待评审 / ⬜ 未开始 / 🚧 进行中 / ✅ 完成。
> 方案对比见 [plan.md](./plan.md) §7；评审通过后转成 AC-08+ 与 T7+。

| ID | 优化点 | 现状 | 目标 | 状态 |
|---|---|---|---|---|
| OPT-01 | 查看 / 编辑容器 | 查看、编辑、新增都复用框架 `schema-view` 的 `el-drawer`，固定 `:size="550"`（`edit-form.vue` / `detail-pannel.vue` / `crearte-form.vue`）；长正文和宽内容在抽屉里局促 | 改为全屏弹窗**或**独立路由页，二选一（需评审） | 🟡 待评审 |
| OPT-02 | Markdown 编辑器 | 自研 `markdown-editor.vue`（textarea + 预览，先转义再渲染），无工具栏、快捷键，也没有表格 / 图片能力 | 引入成熟第三方 Markdown 组件（具体库待评审） | 🟡 待评审 |
| OPT-03 | 表格窄屏自适应 | `model/content/model.js` 列宽写死：`id` 300 + `title` 260 + `status` 110 + `author_id` 300 + `created_at` 210 + `updated_at` 210 ≈ 1390px，操作列 `fixed="right"`；窄屏只能横向滚动 | 列宽可管理：关键列改 `min-width`、次要列按断点隐藏、操作列收窄 | ⬜ 未开始 |

### 7.1 待评审问题

- **OPT-01**
  - 选全屏弹窗（改框架 `schema-view`，所有模块受益，但动框架）还是独立路由页（可深链 / 刷新，只动 article，但要处理返回列表时的筛选与分页状态）？
  - 若走路由：路径形态（如 `/view/dashboard/article/:id`）是否合适？是否复用 `schema-form`？
  - 弹窗方案是否接受「仍是遮罩层、不能深链」？
- **OPT-02**
  - 候选库待列（如 `md-editor-v3`、`@kangc/v-md-editor`、`vditor`、`bytemd`），按 Vue 3 / Vite 兼容、体积、暗色主题、XSS 消毒、图片上传、`el-form` 校验集成、license 评分；
  - 是否同时把 `detailPannel` 的正文从纯文本升级为渲染后的 HTML（需要消毒策略）？
- **OPT-03**
  - 断点定在哪（如 768 / 1200）？哪些列可隐藏（`id`、`author_id`、`updated_at`）？
  - 操作列改图标 / 「更多」菜单是否可接受？移动端是否降级为卡片列表？

### 7.2 评审后的去向

- 通过：在 §5 追加 `AC-08+`，在 [tasks.md](./tasks.md) 的候选池登记为 T7+；
- 不通过或继续观察：保留 `🟡 待评审` / 改回 `⬜ 未开始`，不进入 tasks。
