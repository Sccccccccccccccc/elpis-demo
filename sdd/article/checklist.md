# ✅ 文章管理功能 · Checklist

> 项目：`elpis-demo`（配套框架 `elpis`）
> 版本：v1.2（对应 spec v1.2；已验收范围仍为 v1.1）
> 日期：2026-12-03
> 依据：[spec.md](./spec.md) · [plan.md](./plan.md) · [tasks.md](./tasks.md)
> 状态：✅ AC-01 ~ AC-07 全通过，无未通过 P0 项
> 范围：OPT-01 ~ OPT-03 尚未进入验收，本清单证据只覆盖 v1.1 契约

## 使用说明

- `[x]` = 已通过并附证据，`[ ]` = 未通过或未做；`[P0]` 必须通过，`[P1]` 可带说明延后。
- 证据形式：命令输出、接口响应、截图、日志。
- 任一 P0 不通过，整体不算完成。

约定：

- `BASE_URL`：`http://localhost:3343`（`PORT=3343 npm run dev`），前端 dev server `http://127.0.0.1:9002`（`npm run build:dev`）；
- 本地库：`localhost:5432/blogdb`（Docker 容器 `elpis-postgres`，PostgreSQL 18.6）；
- 演示账号：`admin@blog.local` / `admin123`；
- 连接串只在 gitignored 的 `config/config.local.js` 里，本文不复制；
- 截图在仓库之外：`..\..\..\.acceptance\shots\`；验收脚本：`..\..\..\.acceptance\scripts\`；
- 本次实施新增的验收脚本：`api-client.mjs`、`t2-check.mjs`、`t2-browser.mjs`、`t3-check.mjs`、`t4-check.mjs`、`t4-browser.mjs`、`t4-browser-daterange.mjs`、`t5-browser.mjs`、`t6-regression.mjs`、`t6-anonymous.mjs`、`t6-log-window.mjs`。

## 0. 基线

- [x] **PRE-01 [P0]** 已读 `spec.md` / `plan.md` / `tasks.md`，按 T1–T6 顺序执行。
- [x] **PRE-02 [P0]** `localhost:5432` 正在监听（Docker `elpis-postgres` Up）。
- [x] **PRE-03 [P0]** `blogdb` 可连接，`"user"` 表存在（6 张表：`_prisma_migrations`/`account`/`post`/`session`/`user`/`verification`）。
- [x] **PRE-04 [P0]** 演示账号可登录，`author_id` 取到 `cmx4r6efa0qjcgn11el61iba6`。
- [x] **PRE-05 [P0]** 建表前 `article` 不存在、`post` 3 行；实施后 `post` 仍 3 行。
- [x] **PRE-06 [P0]** 基线 `npm run build:modules` 因 `tsconfig.json` 的 `ignoreDeprecations` 被改成 `5.0` 而报 TS5107；已恢复为 `6.0`（与 HEAD 一致），属基线修复。
- [x] **PRE-07 [P0]** 框架仓 `elpis` 未改动：`git status` 只有实施前就存在的 3 个改动（`app/vite/config/vite.base.js`、`package.json`、`tsconfig.json`）。

### 基线证据

| 项 | 记录 |
|---|---|
| 分支 / HEAD | demo `70ef012`（NestJS 全链路初步走通）；elpis `fe25d29` |
| PostgreSQL | Docker `elpis-postgres`，`PostgreSQL 18.6`，`Etc/UTC` |
| 建表前 | `select to_regclass('public.article')` → 空；`post` = 3 行 |
| Node / npm | node v24.11.1 / npm 11.6.3 |

```text
$ docker exec elpis-postgres psql -U postgres -d blogdb -c "\dt"
 public | _prisma_migrations | table
 public | account            | table
 public | post               | table
 public | session            | table
 public | user               | table
 public | verification       | table

$ docker exec elpis-postgres psql -U postgres -d blogdb -t -c "select to_regclass('public.article')"
(空)

$ docker exec elpis-postgres psql -U postgres -d blogdb -t -c "select count(*) from post"
3

$ cd elpis-demo && npm run build:modules
tsconfig.json(4,25): error TS5107: Option 'moduleResolution=node10' is deprecated ...
# 恢复 ignoreDeprecations: "6.0" 后
$ npm run build:modules
（无输出，exit code 0）
```

## 1. T1 · 建表与初始化脚本

- [x] **T1-01 [P0]** 新增 `db/migrations/001_article.sql`，DDL 与 plan §2 一致，全部 `if not exists`。
- [x] **T1-02 [P0]** 新增 `scripts/db-init.js`：`_ENV` 默认 `local`；`new ConfigService({})` + `new DatabaseProvider(configService)`；按 `;` 切分逐条执行；打印列与索引；结束 `db.db.destroy()`。
- [x] **T1-03 [P0]** `package.json` 增加 `"db:init": "node ./scripts/db-init.js"`。
- [x] **T1-04 [P0]** `npm run db:init` 连跑两次都成功（幂等）。
- [x] **T1-05 [P0]** `article` 14 列、3 个显式索引（另有主键 `article_pkey`）。
- [x] **T1-06 [P0]** `post` 行数建表前后都是 3，未被触碰。
- [x] **T1-07 [P0]** 脚本自带自检（列数 / 索引名），不符时以非 0 退出码失败。

### T1 证据

```text
$ cd elpis-demo && npm run db:init        # 第 1 次
[db:init] env=local，迁移文件 db\migrations\001_article.sql
[db:init] 共 4 条语句
[db:init] 01/4 ok
[db:init] 02/4 ok
[db:init] 03/4 ok
[db:init] 04/4 ok

[db:init] article 列（14 列）：
  id               text                       not null default (gen_random_uuid())::text
  title            character varying          not null
  slug             character varying          null
  summary          character varying          null
  content          text                       not null default ''::text
  content_format   character varying          not null default 'markdown'::character varying
  category         character varying          null
  tags             ARRAY                      not null default '{}'::text[]
  status           character varying          not null default 'draft'::character varying
  version          integer                    not null default 1
  author_id        text                       null
  published_at     timestamp with time zone   null
  created_at       timestamp with time zone   not null default now()
  updated_at       timestamp with time zone   not null default now()

[db:init] article 索引（主键 1 个 + 显式 3 个）：
  article_created_at_idx   CREATE INDEX article_created_at_idx ON public.article USING btree (created_at DESC)
  article_pkey             CREATE UNIQUE INDEX article_pkey ON public.article USING btree (id)
  article_slug_uidx        CREATE UNIQUE INDEX article_slug_uidx ON public.article USING btree (slug) WHERE (slug IS NOT NULL)
  article_status_idx       CREATE INDEX article_status_idx ON public.article USING btree (status)

[db:init] 数据量：
  article 13 行
  post    3 行（本脚本不碰 post）

[db:init] 自检：
  OK   article 列数 = 14
  OK   显式索引 = 3

$ npm run db:init                          # 第 2 次（幂等）
[db:init] 共 4 条语句 / 01..04 ok
  OK   article 列数 = 14
  OK   显式索引 = 3
```

| 验收点 | 证据 |
|---|---|
| 幂等 | 连续两次 `npm run db:init` 均 4/4 ok，自检 PASS |
| 14 列 | `information_schema.columns` 查询与脚本输出均为 14 |
| 3 个显式索引 | `article_slug_uidx` / `article_status_idx` / `article_created_at_idx`，另有 `article_pkey` |
| `post` 不变 | 建表前后均 3 行；SQL 只操作 `article` |

## 2. T2 · 板块与项目配置

- [x] **T2-01 [P0]** 新增 `model/content/model.js`：`model: 'dashboard'`、`name: '内容管理'`、`desc`；菜单 `key: 'article'`、`name: '文章管理'`、`menuType: 'module'`、`moduleType: 'schema'`、`schemaConfig.api: '/api/project/article'`。
- [x] **T2-02 [P0]** 新增 `model/content/project/article.js`：`name: '编程知识文章'`、`desc`、`homePage: '/schema?project_key=article&key=article'`。
- [x] **T2-03 [P0]** `/api/project/model_list` 出现「内容管理 → 编程知识文章」。
- [x] **T2-04 [P0]** 项目列表页出现「内容管理」板块与「编程知识文章」卡片。
- [x] **T2-05 [P0]** 点「进入」打开的地址是 `/view/dashboard/schema?project_key=article&key=article`，HTTP 200，无 404。
- [x] **T2-06 [P0]** 页面控制台无 Router warning、无未捕获异常；`schema-view` 已挂载、菜单显示「文章管理」。

### T2 证据

```text
$ node t2-check.mjs
PASS 登录成功
PASS model_list 200
PASS 存在「内容管理」板块 -> 内容管理
PASS 存在项目「编程知识文章」 -> 编程知识文章
PASS 项目 homePage 正确 -> /schema?project_key=article&key=article
PASS Dashboard 页面 200（不 404） -> status=200
PASS 页面是 dashboard 模板
PASS 项目列表页 200 -> status=200

项目卡片： [
  { model: '电商系统', projects: [ '狗东11', '并夕夕', '淘宝' ] },
  { model: '内容管理', projects: [ '编程知识文章' ] },
  { model: '课程管理', projects: [ 'B站大学', '抖音课堂' ] }
]

$ node t2-browser.mjs
板块标题： [ '电商系统', '内容管理', '课程管理' ]
内容管理卡片存在： true
Dashboard URL： /view/dashboard/schema?project_key=article&key=article
页面包含「文章管理」： true
菜单项： [ '文章管理' ]
是否有空视图提示： false
schema-view 已挂载： true
Router warning 数： 0
未捕获异常： []
```

| 验收点 | 证据 |
|---|---|
| 项目卡片 | `t2-project-list.png`（内容管理 → 编程知识文章） |
| 进入 Dashboard | `t2-dashboard-article.png`，URL 与 spec §3.1 一致 |
| 无 Router warning | 浏览器 console 统计 = 0 |

## 3. T3 · 文章 API

- [x] **T3-01 [P0]** 新增 `app/modules/article/article.module.ts`，声明 controller + service（参考 `product.module.ts`）。
- [x] **T3-02 [P0]** `article.service.ts` 注入 `DatabaseProvider`（框架 `ExtendModule` 是 `@Global`，未 import 框架内部 Module）；list 用 `count(*)` + `limit/offset`，其余参数化查询。
- [x] **T3-03 [P0]** 新增 dto：create / update（+`id`）/ delete（只 `id`）/ get（`id`）/ list query（`page/size/title/status/created_at_start/created_at_end`）。
- [x] **T3-04 [P0]** `article.controller.ts`：`@Controller('api/project')`，5 条路径 `article/list`、`article`（GET/POST/PUT/DELETE），统一 `this.success(data, metadata)`。
- [x] **T3-05 [P0]** 新增 → 列表出现；编辑 → 落库；删除 → 消失。
- [x] **T3-06 [P0]** 空 `title` → `442`；缺 `project_key` → `446`；匿名 → `401`。
- [x] **T3-07 [P0]** `author_id` 取当前登录用户；发布态写 `published_at`；更新 `updated_at`/`version`。
- [x] **T3-08 [P0]** 服务端编译 0 error，Nest 启动日志映射 5 条 `ArticleController` 路由。

### T3 证据

```text
$ npm run dev（PORT=3343）启动日志
[RouterExplorer] Mapped {/api/project/article/list, GET} route
[RouterExplorer] Mapped {/api/project/article, GET} route
[RouterExplorer] Mapped {/api/project/article, POST} route
[RouterExplorer] Mapped {/api/project/article, PUT} route
[RouterExplorer] Mapped {/api/project/article, DELETE} route

$ node t3-check.mjs
PASS 列表接口 200 且 success -> {"total":0,"page":1,"size":10}
新增响应： {"success":true,"data":{"id":"159b5234-...","title":"Vue 3 响应式原理","status":"draft","author_id":"cmx4r6efa0qjcgn11el61iba6","created_at":"2026-12-02T16:36:06.767Z",...}}
PASS 新增返回 id
PASS author_id = 当前登录用户 -> cmx4r6efa0qjcgn11el61iba6 / cmx4r6efa0qjcgn11el61iba6
PASS 列表出现新增文章 -> total=1
PASS 总条数 +1 -> 1
PASS 详情正文正确 -> "# 响应式 ... `ref` 与 `reactive` ..."
PASS 编辑 success
PASS 编辑已落库（标题） -> Vue 3 响应式原理（修订）
PASS 编辑已落库（正文） -> # 修订 ... `computed` ...
PASS 发布态写 published_at -> 2026-12-02T16:36:06.786Z
PASS 更新时间不早于创建时间 -> 16:36:06.767Z -> 16:36:06.786Z
PASS 删除 success -> {"success":true,"data":{"id":"cee14b97-..."},"metadata":{}}
PASS 删除后列表消失
PASS 空 title 返回 442 -> {"success":false,"message":"参数校验失败","code":442}
PASS 缺 title 返回 442
PASS 空白 title 返回 442
PASS 非法 status 返回 442
PASS 缺 project_key 返回 446 -> {"success":false,"message":"缺少项目标识","code":446}
PASS 匿名返回 401 -> {"success":false,"code":401,"message":"未登录或登录已过期"}
PASS 清理测试数据
```

| 场景 | 期望 | 实际 |
|---|---|---|
| POST `/api/project/article` | `success:true`，返回 `id` / `author_id` | 与期望一致 |
| GET `/api/project/article/list` | `metadata.total` + 分页 | 与期望一致 |
| GET `/api/project/article?id=` | 整行（含正文） | 与期望一致 |
| PUT | 标题 / 正文 / 状态落库 | 与期望一致 |
| DELETE | 行消失 | 与期望一致 |
| 空标题 | `code:442` | 与期望一致 |
| 缺 `project_key` | `code:446` | 与期望一致 |
| 匿名 | `code:401` | 与期望一致 |

> `tasks.md` 里 T3 原写 `create_time_start/create_time_end`，与 T4 的 `created_at` + dateRange（前端拆成 `created_at_start` / `created_at_end`）冲突；已先改 `tasks.md` 再实施，见 T3 步骤 3 备注。

## 4. T4 · 列表页接线

- [x] **T4-01 [P0]** schema 补列：`tableOption` 只给 `id/title/status/author_id/created_at/updated_at`。
- [x] **T4-02 [P0]** `searchOption` 给 `title`（input）、`status`（select，含「全部」`-1`）、`created_at`（dateRange）。
- [x] **T4-03 [P0]** `tableConfig.headerButtons`（新增文章）+ `rowButtons`（查看 / 修改 / 删除）；删除用 `eventOption.params = { id: 'schema::id' }`。
- [x] **T4-04 [P0]** `componentConfig.createForm / editForm / detailPannel` 都写 `mainKey: 'id'`。
- [x] **T4-05 [P0]** 列表显示真实数据（PostgreSQL），总条数正确。
- [x] **T4-06 [P0]** 标题模糊 / 状态 / 时间区间筛选生效；切页请求带 `page` / `size`。
- [x] **T4-07 [P0]** **BASE-03 适配**：框架 `schema-search-bar` 的 `:ref="searchComList"` 在 Vue 3 下收集不到子组件，业务侧用 `app/pages/widgets/schema-search-bar/complex-view/framework-search-item/framework-search-item.vue` 补注册（不改框架），搜索 / 重置恢复。
  > 初始 `load` 仍不会触发：框架按 `properties` 数量计已加载子组件（本页 6 个字段只有 3 个有 `searchOption`）；初始无筛选等价于「全部」，不影响 AC。
- [x] **T4-08 [P0]** 时间区间按 `config.timezone`（默认 `Asia/Shanghai`）的自然日换算成瞬时，避免 UTC 容器与本地日期错位。

### T4 证据

API（12 条真实数据，服务端分页 / 筛选）：

```text
$ node t4-check.mjs
清理旧数据 0 条
PASS 批量新增 12 条 -> 12
PASS 总条数 = 12 -> 12
PASS 第 1 页 5 条 -> 5
PASS 第 2 页 5 条 -> 5
PASS 第 3 页 2 条 -> 2
PASS metadata 回显 page/size -> {"total":12,"page":2,"size":5}
PASS 第 1 / 2 页不重复
PASS 标题模糊 Vue = 5 -> 5
PASS 标题模糊 响应式 = 5 -> 5
PASS 标题无匹配 = 0 -> 0
PASS 状态 published = 5 -> 5
PASS 状态 -1（全部）= 12 -> 12
PASS 时间区间 = 今天(2026-12-03) -> 12 -> 12
PASS 区间起点=明天 -> 0 -> 0
PASS 区间终点=昨天 -> 0 -> 0
PASS 标题 + 状态组合 = 2 -> 2
```

浏览器（UI 点击筛选 / 分页）：

```text
$ node t4-browser.mjs
首屏总条数： 共 12 条
首屏行数： 10
表头： [ '文章ID', '标题', '状态', '作者', '创建时间', '更新时间', '操作' ]
首个列表请求 query： { page: '1', size: '10' }
第 2 页请求 query： { page: '2', size: '10' }
第 2 页行数： 2
筛选请求 query： { title: 'Vue', status: '-1', page: '1', size: '10' }
筛选后总条数： 共 5 条
筛选后标题： [ 'Vue 响应式原理 05', ... 'Vue 响应式原理 01' ]
状态筛选请求 query： { title: 'Vue', status: 'published', page: '1', size: '10' }
状态筛选后总条数： 共 2 条
console error： []
未捕获异常： []

$ node t4-browser-daterange.mjs
区间输入框： [ '2026-12-03', '2026-12-03' ]
日期筛选请求 query： { status: '-1', created_at_start: '2026-12-03', created_at_end: '2026-12-03', page: '1', size: '10' }
筛选后总条数： 共 12 条
筛选后行数： 10
console error： []
```

| 验收点 | 证据 |
|---|---|
| 真实数据 | 12 条由 API 写入 `blogdb.article`，列表分页显示 10 + 2 |
| 总条数 | 分页器「共 12 条」与 `metadata.total` 一致 |
| 标题模糊 | UI 输入 `Vue` → 请求带 `title=Vue`，5 条 |
| 状态 | `status=published` → 2 条；「全部」为 `-1` |
| 时间区间 | 选「今天」→ `created_at_start/end=2026-12-03`，12 条 |
| 切页参数 | 第 2 页请求 `page=2&size=10` |
| 截图 | `t4-article-list.png` / `t4-article-filter.png` / `t4-article-daterange.png` |

## 5. T5 · 正文编辑

- [x] **T5-01 [P0]** 新增 `app/pages/widgets/schema-form/complex-view/markdown-editor/markdown-editor.vue`（textarea + 实时预览，先转义再套 Markdown，链接只放行 http(s)/站内路径）。
- [x] **T5-02 [P0]** `app/pages/widgets/schema-form/form-item-config.js` 注册 `markdown` comType。
- [x] **T5-03 [P0]** schema 的 `content` 配 `createFormOption` / `editFormOption` / `detailPannelOption`，**不给** `tableOption`。
- [x] **T5-04 [P0]** 新建、编辑时正文可输入并保存。
- [x] **T5-05 [P0]** 刷新后详情仍能看到正文（含编辑后的内容）。
- [x] **T5-06 [P0]** 表格不显示正文列。
- [x] **T5-07 [P0]** 新建表单不放「状态」：框架 `select` 的 `model` 默认值是 `{}`（BASE-04），新建时会初始化为非法值并卡住校验；状态由后端默认 `draft`，建好后在编辑里改。

### T5 证据

```text
$ node t5-browser.mjs
表头（不应有正文）： [ '文章ID', '标题', '状态', '作者', '创建时间', '更新时间', '操作' ]
新建抽屉打开： true
抽屉内控件： [ '标题', '正文' ]
预览 HTML 片段： <h1>一级标题</h1><p>这是 <strong>加粗</strong> 与 <code>行内代码</code>，... <a href="https://example.com" ...>elpis</a>。</p><ul><li>列表项一</li>...</ul><pre class="markdown-editor__code"><code>const answer = 42</code></pre>
预览包含 h1/strong/code： { h1: true, strong: true, code: true, list: true }
API 列表命中： true c3c9aa43-3272-4e33-b5e5-a6577dd937cf
API 正文落库： "# 一级标题\n\n这是 **加粗** 与 `行内代码`，以及一个链接 [elpis](https://example.com)。\n\n- 列表项一\n- 列表项二\n\n```\nconst answer = 42\n```"
详情文本： 文章详情 ... 标题 Markdown 验收文章 正文 # 一级标题 ... 状态 草稿 ... 更新时间 2026-12-02T16:46:01.605Z
编辑回显正文前 80 字： "# 一级标题\n\n这是 **加粗** 与 `行内代码`，..."
修改后预览： <h1>修订后的标题</h1><p>补充一段 <em>斜体</em> 说明。</p>
编辑后 API 正文： "# 修订后的标题\n\n补充一段 *斜体* 说明。"
刷新后详情文本： 文章详情 ... 正文 # 修订后的标题 补充一段 *斜体* 说明。 ... 更新时间 2026-12-02T16:46:07.478Z
console error： []
未捕获异常： []
```

| 验收点 | 证据 |
|---|---|
| 新建可输入 | 新建抽屉「标题 / 正文」，预览实时渲染 |
| 保存落库 | `GET /api/project/article?id=...` 返回完整 Markdown 正文 |
| 编辑回显 | 编辑抽屉 textarea 回填原正文，可改并保存 |
| 刷新后可见 | 刷新页面再开详情，正文为修订后的内容 |
| 表格无正文列 | 表头仅 6 个业务列 + 操作 |
| 截图 | `t5-markdown-create.png` / `t5-markdown-detail.png` / `t5-markdown-edit.png` / `t5-markdown-detail-after-refresh.png` |

## 6. 验收（AC-01 ~ AC-07）

| AC | 结论 | 证据 |
|---|---|---|
| **AC-01 建表** | 通过 | §1：两次 `npm run db:init` 幂等；14 列 / 3 显式索引；`post` 3 行不变 |
| **AC-02 板块** | 通过 | §2：项目列表「内容管理 → 编程知识文章」，可进入 `/view/dashboard/schema?project_key=article&key=article` |
| **AC-03 列表** | 通过 | §4：分页、标题模糊、状态、时间区间全部生效；数据来自 `blogdb.article` |
| **AC-04 CRUD** | 通过 | §3 + §5：新增 / 编辑 / 删除落库，刷新保持；空标题 `442` |
| **AC-05 正文** | 通过 | §5：Markdown 写入并回显；表格不显示正文列 |
| **AC-06 安全** | 通过 | 匿名页面 302 登录、API `401`；日志无连接串、无正文 |
| **AC-07 回归** | 通过 | 见 §7：business / course 面板与商品列表 / 搜索 / 接口 CRUD 正常；`npm run build:modules` 通过 |

### AC-06 证据

```text
$ node t6-anonymous.mjs
status: 302
location: /view/login?redirect=%2Fview%2Fdashboard%2Fschema%3Fproject_key%3Darticle%26key%3Darticle
cache-control: no-store
login page status: 200
login cache-control: no-store

$ node t3-check.mjs（摘录）
PASS 匿名返回 401 -> {"success":false,"code":401,"message":"未登录或登录已过期"}
PASS 缺 project_key 返回 446 -> {"success":false,"message":"缺少项目标识","code":446}

$ git check-ignore -v config/config.local.js
.gitignore:2:config.local.js	config/config.local.js

$ 日志脱敏（独立 3443 实例，日志落 .acceptance/logs/server-ac06.log，请求含正文标记）
SELECT 命中数：
postgresql:// = 0
postgres://   = 0
123456        = 0
eyJhbGciOi    = 0
SECRET-LOG-MARKDOWN = 0
日志脱敏检查   = 0
内容不得进日志 = 0
```

## 7. T6 · 回归、构建与文档

- [x] **REG-01 [P0]** 项目列表 3 个板块 / 6 张卡片正常。
- [x] **REG-02 [P0]** `business` 项目「狗东11」菜单含 商品 / 订单 / 客户 + 店铺设置 / 店铺资质；`course`「B站大学」菜单含 视频 / 用户 / 课程资料。
- [x] **REG-03 [P0]** 商品列表 3 行；标题搜索「香蕉」= 1 行；状态筛选 = 2 行；UI 搜索生效（BASE-03 适配后不再失效）。
- [x] **REG-04 [P0]** 商品接口 CRUD：新增 / 编辑正常；删除缺 `product_key` 仍 `442`（BASE-01 基线缺陷，未扩大范围修），补齐后成功。
- [x] **REG-04b [P0]** 商品 UI 的 CRUD 与实施前一致（未变差）：新增仍被框架 `select` / `input-number` 的 `model` 默认值卡住（0 个 POST）；删除只发 `product_id`，返回 `442`（BASE-01 / BASE-02）。
- [x] **REG-05 [P0]** 文章列表在回归后仍为 13 行，未被回归步骤破坏。
- [x] **REG-06 [P0]** `npm run build:modules` exit code 0。
- [x] **REG-07 [P0]** 三个页面（项目列表 / 商品 schema / 课程 todo）console 无 error、无未捕获异常。
- [x] **REG-08 [P0]** 框架仓未改动；demo `git status` 的改动与 plan §4 一致。

### 回归证据

```text
$ node t6-regression.mjs
PASS 板块数 = 3 -> 3
PASS business 项目「狗东11」菜单含 商品/订单/客户 + 自有菜单 -> ["商品管理","订单管理","客户管理","店铺设置","店铺资质"]
PASS course 项目「B站大学」菜单含 视频/用户/课程资料 -> ["视频管理","用户管理","课程资料"]
PASS 商品列表 3 行 -> 3
PASS 商品标题搜索 1 行 -> [{"product_id":"2","product_name":"香蕉",...}]
PASS 商品状态筛选 2 行 -> 2
PASS 商品新增接口正常 -> {"success":true,...}
PASS 商品编辑接口正常
PASS 商品删除仍缺 product_key -> 442（BASE-01 基线缺陷）
PASS 商品删除补 product_key 正常 -> {"success":true,...}
PASS 文章列表仍返回数据 -> total=13
PASS 项目列表 3 个板块 6 张卡片
PASS 商品页渲染 3 行且无报错
PASS 商品搜索 UI 生效（1 行）
课程 Dashboard： { status: 'B站大学 视频管理 用户管理 课程资料 B站大学 Admin todo-view', hasTodo: true }
console error： []
未捕获异常： []

$ npm run build:modules
（无输出，exit code 0）

$ node t6-product-ui.mjs                  # 商品 UI 基线（与 auth 模块 REG-04 记录一致）
UI 新增商品发出的 POST 请求数： 0
表单错误： [ '类型不匹配，必须为number类型', '类型不匹配，必须为number类型', '不在枚举范围内' ]
UI 删除商品请求： [ '{"product_id":"1"}' ]
删除提示： [ '请求参数异常' ]
商品行数： 3
```

`git status`（demo）：

```text
 M app/pages/widgets/schema-form/form-item-config.js
 M app/pages/widgets/schema-search-bar/search-item-config.js
 M config/config.default.js
 M package.json
 M sdd/README.md
 M model/business/project/jd.js          # 实施前既有改动，本次未动
?? app/modules/article/
?? app/pages/widgets/schema-form/complex-view/markdown-editor/
?? app/pages/widgets/schema-search-bar/complex-view/framework-search-item/
?? db/
?? model/content/
?? scripts/
?? sdd/article/
```

`git status`（elpis 框架，均为实施前既有改动）：

```text
 M app/vite/config/vite.base.js
 M package.json
 M tsconfig.json
```

与 plan §4 的对照：板块 / 项目 / 接口 / 列表页 / 搜索组件 / 正文编辑 / 建表 / 时区 均一一对应；未改 `elpis` 框架、`post` 表、`auth` / `business` / `course`。

## 8. 残余风险与说明

1. **BASE-03（框架搜索栏 ref 缺陷）**：`schema-search-bar.vue` 用 `:ref="searchComList"` 收集子组件，Vue 3 下永远空数组；本次用业务包装组件补注册，不改框架。框架升级后应复核包装组件是否仍然必要。
2. **BASE-04（框架 select `model` 默认值）**：`select.vue` / `input-number.vue` 的 `model` prop 默认是 `{}`，新建表单会拿到非法初值；本次新建表单不放状态、由后端默认 `draft`，编辑态正常。商品新增表单的同类问题（BASE-02）不在本次范围。
3. **BASE-01（商品删除强制 `product_key`）**：保持基线行为，未修；UI 删除仍会 `442`（auth 模块已记录）。
4. **详情正文不渲染 Markdown**：框架 `detail-pannel` 只做文本展示，正文以纯文本显示（验收要求「能看到正文」已满足）；渲染式详情需另开任务。
5. **Prisma drift**：`article` 为手工 DDL，按 plan §3.3，先在 nextJS 侧 `prisma db pull` 认领，未完成前不要在 nextJS 跑 `migrate dev` / `migrate reset`。
6. **时间区间时区**：按 `config.timezone`（默认 `Asia/Shanghai`）解释日期；切换部署时区需要同步改配置。
7. **本地数据**：验收造了 13 条文章数据（12 条 T4 种子 + 1 条 T5 Markdown 用例），未清理；容器删除后需重新 `npm run db:init`。

## 9. 签字

| 角色 | 姓名 | 日期 | 结论 |
|---|---|---|---|
| 实施人 | lead | 2026-12-03 | AC-01 ~ AC-07 通过，可交付 |
| 复核人 |  |  | 待人工复核 |
| 备注 |  |  | BASE-01 / BASE-02 仍为基线缺陷；BASE-03 / BASE-04 已在业务侧规避并记录 |
