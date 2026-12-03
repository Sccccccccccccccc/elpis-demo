# 🔐 用户登录功能 · Tasks

> 项目：`elpis-demo`（配套框架 `elpis`）
> 版本：v2.1（与 spec / checklist 对齐）
> 日期：2026-12-01
> 依赖：[spec.md](./spec.md) · 验收：[checklist.md](./checklist.md)
> ⚠️ 正文为 1.0 期任务记录（`app.database` / Koa 中间件），Nest 迁移后的现状尚未回写，待补。

## 执行规则

1. 按 T1 → T5 顺序执行，一次只做一条。
2. 只改本条任务列出的文件；需要扩大范围时先改 `spec.md`。
3. 不提交数据库连接串、密码、JWT 密钥。
4. 每条完成后按“验证”跑一遍，再进入下一条。
5. 发现实现与 spec 不一致，先回写文档，不靠聊天记录。
6. 总览「状态」列是唯一进度源：`✅ 完成` / `🚧 进行中` / `⬜ 未开始`。

## 📊 任务总览

| ID | 状态 | 任务 | 主要产物 | 完成信号 |
|---|---|---|---|---|
| T1 | ✅ 完成 | 数据库连接 | `app.database`、三套 db 配置 | `SELECT 1` 成功，日志无连接串 |
| T2 | ✅ 完成 | 登录页样式 | `/view/login` 页面 + 简单样式 | 页面可打开、表单可交互 |
| T3 | ✅ 完成 | 登录 API | 查库校验、JWT、登录接口 | 正确账号拿到 Cookie，错误账号 40101 |
| T4 | ✅ 完成 | 登录校验与登出 | 页面/API 守卫、页头退出 | 匿名被拦，退出后回登录页 |
| T5 | ✅ 完成 | 联调验收 | 测试记录、回归结果 | checklist P0 通过（REG-04 为基线缺陷，见 checklist） |

**进度**：✅ 5/5 完成（REG-04 单独记录）

---

## T1 · 建立数据库连接

### 目标

在框架层新增一个可复用的 PostgreSQL 连接能力，配置从 `elpis-demo/config` 读取，并通过 `app.database` 暴露。

### 前置检查

当前机器尚未检测到 `localhost:5432` 监听。开始前先：

1. 启动本地 PostgreSQL（本机服务或 Docker Desktop 中的 Postgres）；
2. 确认 `blogdb` 可连接；
3. 确认 `"user"` / `"account"` 表存在；
4. 确认演示账号存在：
   - `admin@blog.local`
   - 密码 `admin123`
5. 如果本地库是空的，先在 nextJS 项目执行其现有 Prisma seed，不要在 elpis-demo 里另造一套表。

### 改动文件

- `elpis/app/extend/database.js`（新增）
- `elpis-demo/config/config.default.js`
- `elpis-demo/config/config.local.js`（gitignored）
- `elpis-demo/config/config.beta.js`
- `elpis-demo/config/config.prod.js`（新增）
- `elpis-core/loader/config.js`
- `elpis/app/middleware/api-params-verify.js`

> 配置实际在 `elpis-demo/config/`，不是 `app/config/`。  
> `app/extend/database.js` 会被挂载为 **`app.database`**。

### 实施步骤

1. **配置**
   - `config.default.js` 保留 `db: {}` 和连接池默认值；
   - `config.local.js` 增加 `db.connectionString`，值从 nextJS 项目 `.env` 的 `DATABASE_URL` 复制；该文件已被 gitignore；
   - `config.beta.js` 和新增的 `config.prod.js` 使用：
     `process.env.POSTGRES_URL || process.env.PRISMA_DATABASE_URL || process.env.DATABASE_URL`；
   - 不在任何可提交文件中写连接串。
2. **数据库能力**
   - 在 `elpis/app/extend/database.js` 引入 `pg`，创建 `Pool`；
   - 支持 `connectionString` 和 `pool` 配置；
   - 暴露 `pool`、`query`、`getClient`、`healthCheck`、`close`；
   - 启动时异步 `SELECT 1`，成功 / 失败只记录 host、database 和错误 message；
   - `app.logger` 可能还没加载，启动日志用 `console` 或 `setImmediate` 延后；
   - 监听 `pool.on('error')`，避免空闲连接错误导致进程崩溃；
   - 非 local 缺少 `connectionString` 时直接抛错，阻止启动。
3. **配置与请求日志**
   - 删除 `elpis-core/loader/config.js` 中打印完整 `app.config` 的日志；
   - 只保留环境名称等不含敏感值的信息；
   - `api-params-verify.js` 在打印 body / headers 前生成脱敏副本（`password`、`token`、`authorization`、`cookie`、`set-cookie`、`s_sign` 等）；
   - 不能原地修改 `ctx.request.body`，否则登录密码会变成 `[REDACTED]`；
   - Ajv 校验失败时只记录 `instancePath` / `keyword` / `message` / `params`，不打印带 `data` 的原始 errors。
4. **本地自测**
   - 启动 demo，确认日志出现数据库连接成功；
   - 用 `select 1` 或登录接口验证查询可用；
   - 临时断开数据库，确认错误信息不包含连接串。

### 完成标准

- `app.database.query('select 1')` 可用；
- 本地 5432 连接成功，`blogdb` 表可查询；
- 启动日志不含 `postgres://`、密码、完整配置；
- 参数日志中的密码 / Cookie / `s_sign` 已脱敏，且请求体未被改写；
- 非 local 缺连接串时启动失败；
- 其余页面仍可启动。

### 验证

```powershell
cd C:\Users\WWW11\Desktop\learn\my-fullstack-journey\elpis\elpis-demo
npm run dev
```

检查启动日志；T3 登录接口能查到用户，说明连接池实际可用。

---

## T2 · 创建登录页与简单样式

### 目标

新增 `/view/login`，先做一个够用的 demo 页面，不引入新的静态目录或复杂设计。

### 改动文件

- `elpis-demo/app/pages/login/entry.login.js`（新增）
- `elpis-demo/app/pages/login/login.vue`（新增）

### 实施步骤

1. 入口使用现有 `boot(Login)`，不新增路由表。
2. 页面结构：
   - 全屏深色背景；
   - 居中卡片；
   - 项目 icon（复用 `/static/icon.png`）；
   - 标题“Elpis 管理平台”；
   - 邮箱、密码输入框；
   - 登录按钮。
3. 样式：
   - 写在 `login.vue` 的 `<style lang="less" scoped>`；
   - 使用 Element Plus CSS 变量，跟随现有暗色主题；
   - 最小宽度 320px，不横向滚动；
   - 不新增 `app/public/static` 文件，除非确实需要图片。
4. 交互：
   - 邮箱必填、格式校验；
   - 密码 8–128 位；
   - 提交中 loading；
   - 错误提示区域；
   - 登录请求使用 `curl`，带 `skipAuthRedirect: true`（T4 会实现该选项）；
   - 成功后读取 `redirect`，安全校验后 `window.location.replace`；
   - 默认跳 `/view/project-list`；
   - 不把 JWT 写入 localStorage。
5. 静态目录说明：
   - 现有 `koa-static` 根目录是 `elpis-demo/app/public`；
   - `/static/...` 已可访问；
   - **本任务不修改** `elpis/app/middleware.js`。

### 完成标准

- 重启 Vite 后生成 `app/public/dist/entry.login.tpl`；
- `/view/login` 可渲染，样式在桌面和窄屏正常；
- 空值 / 格式错误不请求；
- 页面不显示演示密码；
- 控制台无未捕获异常。

### 验证

```powershell
cd C:\Users\WWW11\Desktop\learn\my-fullstack-journey\elpis\elpis-demo
npm run build:dev
```

另开终端启动 `npm run dev`，打开：

```text
http://localhost:3343/view/login
```

---

## T3 · 实现登录相关 API

### 目标

用数据库用户完成邮箱 + 密码校验，签发 JWT Cookie，并提供登录、当前用户、登出接口。

### 改动文件

- `elpis-demo/app/service/auth.js`（新增）
- `elpis-demo/app/controller/auth.js`（新增）
- `elpis-demo/app/router/auth.js`（新增）
- `elpis-demo/app/router-schema/auth.js`（新增）
- `elpis-demo/package.json`
- `elpis-demo/package-lock.json`

### 实施步骤

1. **依赖**
   - 增加 `jsonwebtoken@^9.0.2` 直接依赖；
   - `npm install` 后检查 `node_modules/@scccccccc/elpis` junction，如果被清掉就重新 `npm link @scccccccc/elpis`。
2. **auth service**
   - 构造函数只校验 JWT 密钥（`process.env.ELPIS_AUTH_SECRET` 或 local 兜底），不读取 `app.config` / `app.database`；
   - 在请求方法中使用 `app.database.query`；
   - 按 spec §5.3 查询 `"user"` + `"account"`；
   - 按 spec §5.4 校验 better-auth 的 `salt:key` scrypt；
   - 方法至少包括：
     - `verifyCredentials(email, password)`；
     - `issueToken(user)`；
     - `verifyToken(token)`：只验 JWT，返回 `{ id, email, name }`，不查库；
     - `toSafeUser(user)`；
     - `getCookieName()`、`getCookieOptions()`、`getClearCookieOptions()`。
   - 用户不存在、密码错误、哈希格式非法都返回 `null`。
3. **controller**
   - `login`：设置 `no-store`，校验通过后写 Cookie，返回 `{ user }`，不返回 JWT；
   - `me`：无 `ctx.state.user` 时 401，否则返回安全用户；
   - `logout`：清除 `elpis_auth`，幂等成功。
   - controller 构造时不要取 `app.service.auth`，在方法内部取。
4. **router / schema**
   - `POST /api/auth/login`
   - `GET /api/auth/me`
   - `POST /api/auth/logout`
   - schema 按 `{ '/api/auth/login': { post: { body: ... } } }` 声明；
   - 邮箱 5–254、简单格式；密码 8–128。
5. **先不注册全局守卫**，避免登录页未完成时把现有页面全部拦掉。

### 完成标准

- 正确账号返回 `success: true` + `Set-Cookie`，响应无 JWT；
- 错误密码 / 不存在邮箱返回 40101，文案一致；
- 参数错误 442；
- 登录接口仍要求签名头；
- 登出清除 Cookie；
- 数据库异常返回 50000，不暴露 SQL。

### 验证

在 `/view/login` 或 `/view/project-list` 的 Console 中执行签名请求：

```js
const st = Date.now();
const s_sign = md5(`djasiodajdalsjifpasdjoas_${st}`);
const res = await fetch('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', s_t: st, s_sign },
  body: JSON.stringify({ email: 'admin@blog.local', password: 'admin123' })
}).then(r => r.json());
```

检查 Network → Response Headers 的 `Set-Cookie`，再测试错误密码和登出。

---

## T4 · 登录校验与登出

### 目标

让页面和 API 都受登录态保护，页头能显示当前用户并退出。

### 改动文件

- `elpis-demo/app/middleware/auth.js`（新增）
- `elpis-demo/app/middleware.js`
- `elpis/app/pages/common/curl.js`
- `elpis/app/pages/widget/header-container/header-container.vue`

### 实施步骤

1. **auth middleware**
   - 工厂函数只保存 `app`，请求处理时再取 `app.service.auth`；
   - 读取 Cookie，`verifyToken`；
   - 无效 / 过期清 Cookie，异常按未登录处理；
   - 有效时把用户挂到 `ctx.state.user`；
   - `/view/login`（含尾斜杠）公开；
   - 其他 `/view/*` 未登录 302 到 `/view/login?redirect=...`；
   - 所有 `/view/*` 设置 `Cache-Control: no-store`；
   - `/api/*` 默认要求登录，放行 login / logout / body-parser；
   - API 未登录返回 `code: 401`，HTTP 200，`no-store`；
   - 已登录访问登录页跳回安全目标；
   - `redirect` 只允许站内 `/view/`，拒绝登录页、`//`、协议名、反斜杠。
2. **注册中间件**
   - 在 `app/middleware.js` 中 `app.use(app.middlewares.auth)`；
   - 不在这里用异常做启动校验（框架会 catch 业务中间件注册异常）。
3. **curl**
   - 增加 `withCredentials: true`；
   - 增加 `skipAuthRedirect`；
   - `code === 401` 且不在登录页时跳登录；
   - `code === 40101` 用服务端 message 提示，不跳转；
   - 保留现有 442/445/446/50000 行为。
4. **页头**
   - 删除写死的 `admin`；
   - `onMounted` 请求 `/api/auth/me`，显示 `name || email`；
   - 下拉菜单 `command="logout"`；
   - 退出调用 `/api/auth/logout`，成功后跳 `/view/login`；
   - 失败时留在当前页并提示；
   - 不读 localStorage 中的令牌。

### 完成标准

- 匿名访问项目列表 / Dashboard 302 登录页；
- 匿名调用受保护 API 返回 401；
- 登录成功回到目标页，刷新保持；
- 页头显示 `admin@blog.local` 对应的 `Admin`；
- 退出后回登录页，后退无法查看；
- 登录页 40101 不触发全局跳转；
- 不出现重定向循环。

### 验证

1. 无痕窗口打开 `/view/project-list`，确认跳登录。
2. 登录后刷新，确认保持。
3. 删除 Cookie 后在 Dashboard 点商品查询，确认跳登录。
4. 点击页头退出，确认回到登录页。
5. 用 `redirect=//evil.example` 测试站内回退。

---

## T5 · 联调与验收

### 目标

按 `checklist.md` 验证数据库、页面、API、守卫、登出和现有业务回归。

### 改动文件

- 默认不改代码；
- 只修复 T1–T4 已列文件中的缺陷。

### 实施步骤

1. 运行 `npm run build:dev`，确认登录入口和现有入口都生成。
2. 按 checklist 执行：
   - 数据库连接与表数据；
   - 正确 / 错误登录；
   - Cookie 属性；
   - 页面拦截；
   - API 401；
   - 退出与后退；
   - 日志脱敏；
   - 项目列表 + 商品 CRUD 回归。
3. 每次失败记录期望、实际、日志和修复任务。
4. 全部 P0 通过后，在 checklist 签字。

### 完成标准

- checklist 所有 P0 有证据；
- 现有项目列表、Dashboard、商品 CRUD 正常；
- 日志无密码、连接串、JWT；
- 文档与实现一致。

### 验证

```powershell
cd C:\Users\WWW11\Desktop\learn\my-fullstack-journey\elpis\elpis-demo
npm run build:dev
git status --short
git diff --stat
```

## 变更矩阵

| 文件 | T1 | T2 | T3 | T4 | T5 |
|---|---:|---:|---:|---:|---:|
| `elpis/app/extend/database.js` | ● |  |  |  |  |
| `elpis-demo/config/*` | ● |  |  |  |  |
| `elpis-core/loader/config.js` | ● |  |  |  |  |
| `elpis/app/middleware/api-params-verify.js` | ● |  |  |  |  |
| `app/pages/login/*` |  | ● |  |  |  |
| `app/service/auth.js` |  |  | ● |  |  |
| `app/controller/auth.js` |  |  | ● |  |  |
| `app/router/auth.js` |  |  | ● |  |  |
| `app/router-schema/auth.js` |  |  | ● |  |  |
| `package.json` / lock |  |  | ● |  |  |
| `app/middleware/auth.js` |  |  |  | ● |  |
| `app/middleware.js` |  |  |  | ● |  |
| `elpis/app/pages/common/curl.js` |  |  |  | ● |  |
| `elpis/app/pages/widget/header-container/header-container.vue` |  |  |  | ● |  |

## 停止条件

- 本地 PostgreSQL / 表结构 / 演示账号未准备好；
- 连接串或密码需要写进可提交文件；
- 需要新建用户表或修改 nextJS schema；
- 现有商品 CRUD 出现回归；
- 日志仍出现密码、连接串或 JWT；
- 需要把 JWT 放进 URL 或 localStorage。

## 完成记录

| 任务 | 完成人 | 时间 | 证据 |
|---|---|---|---|
| T1 | lead | 2026-12-01 22:0x | 启动日志 `[database] 数据库连接成功（host=localhost port=5432 database=blogdb）`；`app.database` 六个成员 + `query('select 1')` → `[{"ok":1}]`、`healthCheck()` → `true`；`[config] 配置加载完成 env=local keys=name,db,desc`；会话日志 grep：`admin123` / `postgres://` / `123456` / JWT 均为 0 次，`[REDACTED]` 55 次 |
| T2 | lead | 2026-12-01 22:0x | `app/public/dist/entry.login.tpl` 生成；1440/768/320 三档截图无横向溢出；空值/非法邮箱/短密码/超长密码 4 组校验均拦截且 0 次请求；localStorage、sessionStorage 为空 |
| T3 | lead | 2026-12-01 22:0x | 正确登录 → `success:true` + `elpis_auth`（`HttpOnly; SameSite=lax; Path=/`，`exp-iat=7200`），响应体不含 JWT；错误密码/不存在邮箱均 `40101 邮箱或密码错误`；缺密码/非法邮箱/短密码 `442`；无签名 `445`；登出清 Cookie 且幂等；`npm ls` → `jsonwebtoken@9.0.3` |
| T4 | lead | 2026-12-01 22:0x | 匿名 `/view/*` → 302 `/view/login?redirect=...`（`Cache-Control: no-store`）；匿名 API → `code:401` HTTP 200；已登录访问登录页 → 302 `/view/project-list`；`//evil`、`https://`、`/view/login`、反斜杠、`javascript:` 全部回退；页头显示 `Admin`；退出回登录页且 Cookie 清除；退出后后退仍停登录页；删 Cookie 后点搜索 → 跳登录并带 `redirect`；阻断退出接口 → 停留原页 + 提示 |
| T5 | lead | 2026-12-01 22:0x | 项目列表、Dashboard（`/view/dashboard/schema?project_key=jd&key=product`）、商品列表/搜索/分页正常；三个 `entry.*.tpl` 齐全；两个仓库 `git diff --check` 通过；`git status` 与 spec §10 一致（外加 §3.2 的 icon.png）。**REG-04 UI 侧不通过**：基线缺陷 BASE-01 / BASE-02，见 spec §13.1 |

### 与计划的偏差（已回写 spec §3.2 / §13.1）

1. 本地 PostgreSQL 用 Docker 容器 `elpis-postgres`（`postgres:latest`，`5432:5432`）启动，
   并在 nextJS 项目执行 `prisma migrate deploy` + `prisma db seed` 建表灌账号，未在 demo 内另造表。
2. 新增 `elpis-demo/app/public/static/icon.png`：基线 `/static/*` 全部 302，登录页 icon 无法直接复用。
3. `npm install jsonwebtoken` 会移除 `node_modules/@scccccccc/elpis` junction（T3 已预警），
   已用 `npm link @scccccccc/elpis` 恢复。
4. `api-params-verify` 的 442 响应补了 `Cache-Control: no-store`；445 由 `api-sign-verify.js` 产生，
   该文件不在 §10.2 允许改动范围内，故 445 响应仍无 `no-store`（无会话数据，风险可接受）。
5. `curl` 的网络异常分支补了可见提示，用于满足 T4-15「退出失败要提示」。

