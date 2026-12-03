# 🧭 文章管理 · Plan

> 技术方案：建表怎么落、代码怎么拆。
> 版本：v1.2 · 日期：2026-12-03 · 状态：✅ v1.1 已实施；🟡 §7 待评审
> 需求见 [spec.md](./spec.md)，执行顺序见 [tasks.md](./tasks.md)。

## 1. 建表：为什么新建 `article` 而不是复用 `post`

`blogdb` 已有 nextJS 博客的 `post` 表（`id/title/content/published/authorId/createdAt/updatedAt`），但它是 Prisma 管理的业务表，只有 7 列，且只服务博客前台：

| 维度 | 复用 `post` | 新建 `article`（采用） |
|---|---|---|
| 字段 | 无 slug / 摘要 / 分类 / 标签 / 状态 / 版本 | 一次建齐，预留字段不返工 |
| 改列 | 要回 nextJS 改 Prisma migration，跨仓 | elpis-demo 自带 DDL，单仓闭环 |
| 回归 | 改错直接影响博客前台 | 新表，前台零影响 |
| 数据 | 与前台共享 | 不共享，本期不迁移、不同步 |

已知代价：同库两张文章表并存；`post.authorId` 的 NOT NULL + 级联删除不适合后台，新表改可空 + `set null`；Prisma 侧可能判定 drift（§3.3）。

## 2. 表设计

```sql
create table if not exists article (
    id             text primary key default gen_random_uuid()::text,
    title          varchar(200) not null,
    slug           varchar(200),
    summary        varchar(500),
    content        text not null default '',
    content_format varchar(16) not null default 'markdown',
    category       varchar(64),
    tags           text[] not null default '{}',
    status         varchar(16) not null default 'draft'
                     check (status in ('draft', 'published', 'archived')),
    version        integer not null default 1,
    author_id      text references "user"(id) on delete set null,
    published_at   timestamptz,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now()
);

create unique index if not exists article_slug_uidx on article (slug) where slug is not null;
create index if not exists article_status_idx on article (status);
create index if not exists article_created_at_idx on article (created_at desc);
```

> 以上 DDL 已在 `blogdb` 的事务内试跑并回滚：14 列、3 个显式索引、`insert ... returning` 与 FK 均可执行，未留下对象。

字段分组：

- **本期使用**：`id / title / content / status / author_id / published_at / created_at / updated_at`
- **预留不建 UI**：`slug / summary / category / tags / version / content_format`
- **不建列**：评论（将来 `comment.article_id` 反查）、分类树（将来 `category` 表 + `category_id`）、版本历史（将来 `article_version`）

取舍说明：

- `id`：`gen_random_uuid()::text`，PG 13+ 内建，本机 18.6，不需要 `pgcrypto`；字符串主键与 schema-view 一致；
- 时间：`timestamptz`。与 `post` 的 `timestamp` 不一致是有意的（后台跨时区），接口统一返回 ISO；
- `status`：三态 + CHECK，取代 `post.published` 布尔；`published_at` 记录首次发布时间；
- `updated_at`：不建触发器，service 的 UPDATE 显式 `now()`，行为可测；
- `tags`：PG 原生数组，接口直出数组，本期只存不编辑；
- 命名：列全 snake_case，SQL 不再需要像 `post` 那样给列名加引号。

## 3. 建表落地

### 3.1 文件

- `db/migrations/001_article.sql`：上面的 DDL，全部幂等；
- `scripts/db-init.js`：读 SQL → 按 `;` 切分 → 逐条执行 → 打印列与索引；
- `package.json` 增加 `"db:init": "node ./scripts/db-init.js"`。

### 3.2 连接与复用

- 脚本从仓库根运行，`_ENV` 默认 `local`；
- 直接复用框架导出的 `ConfigService` + `DatabaseProvider`（`@scccccccc/elpis/nest`），与运行时同一套合并顺序（框架默认 ← 业务 default ← 环境覆盖），**不新增数据库依赖**；
- 逐条 `db.query(stmt)`，结束时 `db.db.destroy()` 关池，避免脚本挂住；
- SQL 按分号拆分，所以只写普通 DDL，不写函数 / 触发器 / `DO $$`；
- 幂等：`if not exists`，重复跑不报错；
- 回滚：`drop table if exists article;`（只删本表，不碰 `post`）。

### 3.3 与 Prisma 的关系（必读）

- `blogdb` 的 `public` schema 归 nextJS 的 Prisma 管（库里存在 `_prisma_migrations`）；
- 手工建表后，在 nextJS 跑 `prisma migrate dev` 可能判定 drift 并要求 reset；**reset 会 drop `public`，`article` 会一起没**；
- 处理顺序：
  1. 建表后到 nextJS 执行 `npx prisma db pull`，review diff，把 `Article` 纳入 `schema.prisma` 并提交，让 Prisma 认领该表；
  2. 或在 nextJS 用 `prisma migrate dev --create-only` 手写迁移建表，elpis-demo 只消费；
  3. 本期采用 1；未执行前不要在 nextJS 跑 `migrate dev` / `migrate reset`；
- 备选（不做）：表放独立 schema `content`，与 Prisma 彻底隔离，但 `search_path` 和授权要多配一层。

## 4. 分层

| 层 | 落点 | 说明 |
|---|---|---|
| 板块 | `model/content/model.js` | 菜单 + 文章列表 schema |
| 项目 | `model/content/project/article.js` | name / desc / homePage |
| 接口 | `app/modules/article/` | module + controller + service + dto |
| 列表页 | schema-view（复用） | `moduleType: 'schema'` |
| 搜索组件 | `app/pages/widgets/schema-search-bar/` | BASE-03 包装注册，不改框架，见 §5 |
| 正文编辑 | `app/pages/widgets/schema-form/complex-view/markdown-editor/` | `markdown` comType，见 §5 |
| 建表 | `db/` + `scripts/` | 一次性，不参与构建 |
| 时区 | `config/config.default.js` | `timezone` 默认 `Asia/Shanghai`，只用于时间区间筛选 |

## 5. 关键机制

- **schema 参与规则**：字段只有写了对应 `xxxOption` 才会出现在那个组件——`tableOption` 表格列、`searchOption` 搜索项、`createFormOption` 新建、`editFormOption` 编辑、`detailPannelOption` 详情（`schema-view/hook/schema.js`）。正文只给编辑 / 详情，不给 `tableOption`；
- **列表**：前端固定请求 `GET {api}/list`，带 `page` / `size`，读 `metadata.total`（`schema-table.vue`）；后端 SQL 分页，不要学 product 的内存分页；
- **筛选**：`title ilike $n`、`status`（`-1` 为全部，沿用商品约定）、`created_at` 区间；`pg_trgm` 本期不建；
  - 时间区间：`timestamptz` 存 UTC，区间按 `config.timezone`（默认 `Asia/Shanghai`）的自然日换算成瞬时再比较，SQL 形如 `created_at >= (?::date)::timestamp at time zone ?` / `created_at < ((?::date + 1)::timestamp at time zone ?)`，索引仍可用；
  - **框架基线缺陷（BASE-03）**：`schema-search-bar.vue` 用 `:ref="searchComList"`（非函数 ref）在 v-for 里收集子组件，Vue 3 下拿到的是 `ref([])` 解包后的空数组，`setRef` 的 `isArray` 分支遍历 0 次，子组件永远注册不进去 → `getValue()` 永远返回 `{}`，搜索 / 重置失效；
  - **处理（不改框架）**：业务侧 `$businessSearchItemConfig` 覆盖 `input` / `select` / `dateRange` 三个 comType，用包装组件渲染框架原组件，并在 setup 里把 `{ getValue, reset }` 注册进父组件 `searchComList`，卸载时移除；这样 T4 的 schema 仍按 spec 写 `searchOption`，搜索 / 重置按钮恢复工作；
  - 初始 `load` 仍不会触发：框架按 `properties` 数量计已加载子组件（本页 6 个字段只有 3 个有 `searchOption`），初始无筛选等价于「全部」，不影响 AC；
  - 该缺陷在商品页同样存在，包装组件是全局注册的，回归时顺带确认商品搜索不报错（行为只会变好）；
- **删除**：`table-panel` 只发一个主键参数（`schema::id`）；DELETE DTO 只校验 `id`，别学 business 强制 `project_key`（BASE-01 的 442）；
- **新建**：`author_id` 取 `req.user.id`，`status` 默认 `draft`，发布时写 `published_at`；
  - **BASE-04（框架 select `model` 默认值）**：`schema-form/complex-view/select/select.vue`（及 `input-number.vue`）的 `model` prop 默认值是 `{}` 而不是 `undefined`，新建表单里 `model[key]` 为 `undefined` 时会落成 `{}`，`@IsIn` 客户端校验必然「不在枚举范围内」；
  - **处理（不改框架）**：新建表单不放状态字段，状态由后端默认 `draft`；编辑态能拿到字符串，状态可改；
- **更新**：`updated_at = now()`、`version = version + 1`；
- **正文**：在 `app/pages/widgets/schema-form/form-item-config.js` 注册 `markdown` comType（textarea + 预览），不改框架；若 schema-form 回填受限，降级 `moduleType: 'custom'` 整页；
- **错误码**：442 / 446 / 401 / 50000 沿用；SQL 错误由全局 Filter 转 50000，不回传 SQL。

## 6. 风险

| 风险 | 处理 |
|---|---|
| PostgreSQL 未启动 | T1 先验 5432，不通不进入 T2 |
| Prisma drift / reset 误删 | §3.3，先 `db pull` 再跑 migrate |
| `gen_random_uuid` 需 PG ≥ 13 | 本机 18.6；低版本加 `pgcrypto` |
| `"user"` 表不存在导致 FK 建表失败 | 建表前确认 better-auth 表已在 |
| tags 数组在 schema-view 渲染弱 | 本期不进 UI |

## 7. 待评审项的技术选项（评审用）

> 需求与状态见 [spec.md](./spec.md) §7；这里只列选项、影响面和待确认项，结论评审后回写。

### 7.1 OPT-01：全屏弹窗 vs 独立路由页

| 维度 | A 全屏弹窗 | B 独立路由页 |
|---|---|---|
| 改动位置 | 框架 `schema-view` 的 `edit-form.vue` / `detail-pannel.vue` / `crearte-form.vue`（`size` 改 `100%` 或换 `el-dialog`） | 业务 `app/pages/` 新增查看 / 编辑页 + 路由 |
| 覆盖范围 | 所有用 schema-view 的模块一起变 | 只影响 article，可逐步推广 |
| 深链 / 刷新 | 不支持（遮罩层） | 支持 |
| 返回列表 | 天然保留筛选与分页 | 需自己保存 / 恢复查询条件 |
| 主要风险 | 动框架，需回归 business / course / 商品 | 新页面与 `schema-view` 两套取数逻辑 |

倾向（待确认）：先做 A 的全屏版成本最低、收益覆盖全模块；需要深链时再演进到 B。选 A 需先决定是否放开「不改框架」的约束。

### 7.2 OPT-02：Markdown 组件选型维度

- 硬性：Vue 3 + Vite 可直接 `import`；支持 Markdown 原文双向绑定；暗色主题可用。
- 评分：包体积 / 按需加载、XSS 消毒、图片上传（当前无上传接口，需先补）、表格与代码块、快捷键、`el-form` 校验触发、维护活跃度、license。
- 候选（只列名，不锁定）：`md-editor-v3`、`@kangc/v-md-editor`、`vditor`、`bytemd`。
- 集成点：替换 `app/pages/widgets/schema-form/complex-view/markdown-editor/markdown-editor.vue`，`form-item-config.js` 的 `markdown` 注册名不变，接口与表结构不变。
- 附带决策：`detailPannel` 是否渲染 Markdown（需 `v-html` + 消毒，如 DOMPurify），否则保持纯文本。

### 7.3 OPT-03：表格列宽策略

- 现状：`schema-table.vue` 把 `tableOption` 透传给 `el-table-column`（固定 `width`）；操作列 `fixed="right"`，宽度按按钮文案估算（`label.length * 18 + 50`）；`.schema-table` 自身 `overflow: auto`，窄屏整体横向滚动。
- 方案 1（最小改动）：`model/content/model.js` 把 `width` 改 `min-width`，`id` / `author_id` 收窄；列数不变，窄屏仍可能滚动。
- 方案 2（推荐评估）：框架 `schema-table` 支持 `responsive` 配置（断点 + 隐藏列），业务 model 声明类似 `hideBelow: 1200`；需改框架并回归其他模块。
- 方案 3（移动端）：窄屏切换卡片列表；工作量最大，暂不排。
- 待确认：断点、可隐藏列、操作列是否图标化。

## 8. 影响面与约束

- OPT-01 / OPT-03 若改框架 `schema-view` / `schema-table`，与 v1.1「不改 `elpis` 框架」的约束冲突，评审时要明确是否放开；
- OPT-02 只动业务组件，不影响接口与表结构；
- 三项都不改 `article` 表结构。
