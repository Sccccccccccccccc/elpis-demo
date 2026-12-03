# 📋 文章管理 · Tasks

> 顺序执行，一次一条；验证通过再下一条。
> 版本：v1.2 · 日期：2026-12-03 · 状态：✅ T1–T6 完成；🟡 v1.2 候选见下方候选池
> 需求见 [spec.md](./spec.md)，方案见 [plan.md](./plan.md)。

## 执行规则

1. 只改本条列出的文件；要扩大范围，先改 spec / plan。
2. 每条跑「验证」，输出留作 `checklist.md` 证据。
3. 不提交连接串、密码、JWT。
4. 实现与文档不一致，先回写文档。
5. 总览「状态」列是唯一进度源：`✅ 完成` / `🚧 进行中` / `⬜ 未开始`；开工与收尾时更新。
6. v1.2 候选先进「候选池」，评审通过后才编号为 T7+ 并补进总览；未通过不占 T 编号。

## 📊 总览

| ID | 状态 | 任务 | 主要产物 | 完成信号 |
|---|---|---|---|---|
| T1 | ✅ 完成 | 建表与初始化脚本 | `db/migrations/001_article.sql`、`scripts/db-init.js`、`db:init` | 连跑两次不报错；14 列 3 个显式索引；`post` 不变 |
| T2 | ✅ 完成 | 板块与项目配置 | `model/content/model.js`、`project/article.js` | 项目列表出现「内容管理 → 编程知识文章」 |
| T3 | ✅ 完成 | 文章 API | `app/modules/article/*` | 5 个接口落库；442 / 446 正确 |
| T4 | ✅ 完成 | 列表页接线 | 文章 schema | 真实数据、筛选、分页生效 |
| T5 | ✅ 完成 | 正文编辑 | `markdown` comType | 正文保存并回显 |
| T6 | ✅ 完成 | 验收与文档 | `checklist.md`、`sdd/README.md` | AC-01 ~ AC-07 全过 |

**进度**：✅ 6/6 完成（2026-12-03）

## 🟡 v1.2 候选池（评审后转 T7+）

| ID | 优化点 | 依据 | 评审状态 |
|---|---|---|---|
| OPT-01 | 查看 / 编辑容器改全屏弹窗或独立路由页 | [spec.md](./spec.md) §7 / [plan.md](./plan.md) §7.1 | 🟡 待评审 |
| OPT-02 | 引入第三方 Markdown 组件（库待定） | [spec.md](./spec.md) §7 / [plan.md](./plan.md) §7.2 | 🟡 待评审 |
| OPT-03 | 表格窄屏列宽自适应 | [spec.md](./spec.md) §7 / [plan.md](./plan.md) §7.3 | ⬜ 未开始 |

---

## T1 · 建表与初始化脚本

**前置**：`Get-NetTCPConnection -LocalPort 5432 -State Listen` 有监听；`"user"` 表存在。

**步骤**

1. 新增 `db/migrations/001_article.sql`：plan §2 的 DDL，全部 `if not exists`。
2. 新增 `scripts/db-init.js`：`_ENV` 默认 `local`；`new ConfigService({})` + `new DatabaseProvider(configService)`；按 `;` 切分逐条执行；打印 `article` 的列与索引；最后 `db.db.destroy()`。
3. `package.json` 增加 `"db:init": "node ./scripts/db-init.js"`。

**验证**

- `npm run db:init` 连续跑两次都成功（幂等）；
- `article` 14 列、3 个显式索引（另有主键）；
- `select count(*) from post` 与建表前一致。

---

## T2 · 板块与项目配置

**步骤**

1. 新增 `model/content/model.js`：`model: 'dashboard'`、`name: '内容管理'`、`desc`；menu 里 `key: 'article'`、`moduleType: 'schema'`、`schemaConfig.api: '/api/project/article'`。
2. 新增 `model/content/project/article.js`：`name: '编程知识文章'`、`desc`、`homePage: '/schema?project_key=article&key=article'`。

**验证**

- `npm run dev` 后项目列表出现「内容管理 → 编程知识文章」卡片；
- 点「进入」打开 `/view/dashboard/schema?project_key=article&key=article`，不 404、无 Router warning。

---

## T3 · 文章 API

**步骤**

1. 新增 `app/modules/article/article.module.ts`，声明 controller + service（参考 `product.module.ts`）。
2. 新增 `article.service.ts`：注入 `DatabaseProvider`（框架 `ExtendModule` 已是 `@Global`，不需要 import）；list 用 `count(*)` + `limit/offset`，其余参数化查询。
3. 新增 dto：create（`title` 必填 ≤200、`content` 可选、`status` 枚举、`summary` / `slug` 可选）、update（+`id`）、delete（只 `id`）、get（`id`）、list query（`page/size/title/status/created_at_start/created_at_end`）。
   > T4 的搜索字段是 `created_at` + `dateRange`，前端 `date-range.vue` 按「字段名 + `_start` / `_end`」拆分参数，所以 T3 的区间参数名与表列一致，写 `created_at_start` / `created_at_end`，不再沿用商品的 `create_time_*`。
4. 新增 `article.controller.ts`：`@Controller('api/project')`，路径 `article/list`、`article`，返回 `success(data, metadata)`。

**验证**

- 页面或 curl：新增 → 列表出现；编辑 → 落库；删除 → 消失；
- 空 `title` 返回 `442`；缺 `project_key` 返回 `446`；匿名返回 `401`。

---

## T4 · 列表页接线

**步骤**

1. 在 `model/content/model.js` 的 schema 补列：`tableOption` 只给 `id/title/status/author_id/created_at/updated_at`；`searchOption` 给 `title`（input）、`status`（select，含「全部」`-1`）、`created_at`（dateRange）。
2. `tableConfig` 配 headerButtons（新增）与 rowButtons（查看 / 修改 / 删除）；删除用 `eventOption.params = { id: 'schema::id' }`。
3. `componentConfig` 里 `createForm` / `editForm` / `detailPannel` 都写 `mainKey: 'id'`。

**验证**

- 列表显示真实数据，总条数正确；
- 标题模糊 / 状态 / 时间区间筛选生效；
- 切页请求带 `page` / `size`。

---

## T5 · 正文编辑

**步骤**

1. 新增 `app/pages/widgets/schema-form/complex-view/markdown-editor/markdown-editor.vue`（textarea + 预览即可）。
2. 在 `app/pages/widgets/schema-form/form-item-config.js` 注册 `markdown`。
3. schema 里 `content` 配 `createFormOption` / `editFormOption` / `detailPannelOption`，不给 `tableOption`。

**验证**

- 新建、编辑时正文可输入并保存；
- 刷新后详情仍能看到正文；
- 表格不显示正文列。

---

## T6 · 验收与文档

**步骤**

1. 新增 `checklist.md`，AC 逐条写证据（命令输出 / 截图路径）。
2. `sdd/README.md` 表格状态改为「已实施」。
3. 回归 `business` / `course` 面板与商品 CRUD。

**验证**

- AC-01 ~ AC-07 逐条可复现；
- `npm run build:modules` 通过；
- `git status` 的改动与 plan §4 一致。
