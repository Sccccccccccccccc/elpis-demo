# 🔐 用户登录功能 · Spec

> 项目：`elpis-demo`（配套框架 `elpis`）
> 版本：v2.1（含 §3.2 实施补充）
> 日期：2026-12-01
> 状态：✅ 已实施（T1–T5 完成；除 REG-04 基线缺陷外 P0 全通过）
> ⚠️ 正文为 1.0 期实现描述（`app.database` / Koa 中间件），Nest 迁移后的现状尚未回写，待补。

## 1. 目标

在 `elpis-demo` 中完成一套可用的登录闭环：

1. 通过 `elpis` 新增的 `app.database` 能力连接 PostgreSQL；
2. 用数据库中的真实用户完成邮箱 + 密码登录；
3. 未登录不能访问项目列表 / Dashboard，也不能调用业务 API；
4. 页头显示当前用户，退出后回到登录页。

## 2. 非目标

- 用户注册、用户管理后台、角色权限；
- 找回密码、验证码、多因素认证；
- 新建用户表或改造 nextJS 项目的 better-auth 表；
- 使用 `session` 表做服务端会话（本期使用 JWT Cookie）；
- 生产部署、HTTPS 证书、限流和审计系统；
- 重写 Dashboard 或商品业务。

## 3. 现状与约束

- `elpis-demo` 目前没有登录，项目列表和 Dashboard 匿名可访问；
- `elpis-demo/config/config.default.js` 已有 `db: {}` 占位，`config.local.js` 目前没有数据库配置；
- 本地 PostgreSQL 目标库为 nextJS 项目的 `blogdb`，使用其现有 `"user"` / `"account"` 表；
- 当前机器暂未检测到 `localhost:5432` 在监听，实施 T1 前需要先启动本地 PostgreSQL；
- 线上连接串参考 `C:\Users\WWW11\Desktop\nextJS\my-app\.env.production.local` 中的 `POSTGRES_URL` / `PRISMA_DATABASE_URL`，只通过环境变量注入，禁止写入仓库；
- 实际配置目录是 **`elpis-demo/config/`**（框架按项目根目录加载），不是 `app/config/`；
- `elpis` 的 `extend` 加载器会把 `app/extend/xxx.js` 的导出挂到 `app.xxx`，所以 `database.js` 暴露为 **`app.database`**，不是 `app.extend.database`；
- 现有 `koa-static` 根目录是 `process.cwd()/app/public`，即 `elpis-demo/app/public`，登录页样式不需要新增静态目录。

### 3.2 实施阶段发现的实际差异（v2.1 补充）

以下三点是写 spec 时的推断与实际不符，已在实施中按「先回写文档」的规则修正：

1. **`/static/*` 基线不可访问**：`elpis-demo/app/public` 下没有 `static/` 目录，
   `/static/icon.png`、`/static/css/normalize.css` 都会落到 `router.get('*')` 兜底，
   返回 302 到 `homePage`（实测基线 `302 Location: /view/project-list`）。
   因此 T2 新增了 `elpis-demo/app/public/static/icon.png`（从框架复制），
   使登录页能复用 `/static/icon.png`；`koa-static` 配置与 `elpis/app/middleware.js` 未改动。
2. **Dashboard 真实入口是 `/view/dashboard/<module>`**：前端路由表里没有 `/view/dashboard` 本身
   （只有 `/iframe`、`/schema`、`/sider`、`/todo`），访问 `/view/dashboard?...` 会出现
   `[Vue Router warn]: No match found` 且主内容区为空。这是基线行为，不是本次改动引入。
   回归验证应使用 `/view/dashboard/schema?project_key=<项目>&key=<模块>`。
3. **`project_key` 指「项目」不是「模型」**：`business` 是模型 key，项目 key 是
   `jd` / `pdd` / `taobao` / `bilibili` / `tiktok` 等。`/api/project?project_key=business`
   会返回 `50000 获取项目异常`（`projectService.get()` 找不到该 key）。
   因此 checklist 里 `project_key=business` 的验收地址需改成 `project_key=jd`。

未改动，因此**基线即存在**的两个商品功能缺陷见 §13.1。


### 3.1 框架加载顺序

```text
middleware → router-schema → controller → service → config → extend → 全局中间件 → router
```

因此：

- `database.js` 在 config 之后加载，可以直接读 `app.config.db`；
- `app.logger` 也是一个 extend，`database.js` 启动阶段不能假设它已加载；启动日志用 `console` 或 `setImmediate` 延后；
- controller 构造时 `app.service` 尚未挂载，服务要在请求方法里取；
- auth middleware 工厂里不能取 `app.service.auth`，要在请求处理函数里取；
- JWT 密钥只依赖 `process.env` 和 `app.env`，在 service 构造阶段校验；数据库在请求时通过 `app.database` 使用。

## 4. 方案总览

| 层 | 做法 |
|---|---|
| 数据库 | `elpis/app/extend/database.js` 创建 `pg.Pool`，挂载为 `app.database` |
| 配置 | `elpis-demo/config` 分环境提供 `db`：本地用 `config.local.js`，线上用环境变量 |
| 用户来源 | 复用 nextJS / better-auth 的 `"user"` + `"account"` 表，不新建表 |
| 密码校验 | 复刻 better-auth 的 scrypt 参数（`salt:key`，N=16384，r=16，p=1，64 字节） |
| 会话 | JWT 写入 `HttpOnly` Cookie `elpis_auth`，2 小时 |
| 页面 | 新增 `/view/login`，简单居中卡片，scoped CSS |
| 守卫 | 服务端中间件保护 `/view/*` 和 `/api/*` |
| 登出 | 清除 Cookie，页头回到登录页 |
| 框架支撑 | 数据库挂载、日志脱敏、配置日志收敛、`curl` 401、页头用户菜单 |

## 5. 数据库

### 5.1 配置

`config.local.js`（已被 `.gitignore` 忽略，不提交）：

```js
module.exports = {
    name: 'elpis-demo-local',
    db: {
        // 从 nextJS 项目 .env 的 DATABASE_URL 复制，仅本地使用
        connectionString: 'postgresql://...@localhost:5432/blogdb',
    },
};
```

`config.beta.js` / `config.prod.js`（可提交，只有环境变量名）：

```js
module.exports = {
    name: 'elpis-demo-beta',
    db: {
        connectionString:
            process.env.POSTGRES_URL
            || process.env.PRISMA_DATABASE_URL
            || process.env.DATABASE_URL
            || '',
    },
};
```

`config.default.js` 只保留策略和空配置，不写真实连接串。

要求：

- 连接串只出现在 gitignored 的 `config.local.js` 或部署环境变量中；
- 不把 `POSTGRES_URL`、`PRISMA_DATABASE_URL`、密码写进文档、代码、日志；
- 线上 URL 自带 `sslmode=require`，`pg` 使用连接串即可；
- 非 local 缺少连接串时，`database.js` 直接抛错阻止启动；
- local 连接失败时记录不含密码的错误，登录返回 50000，不伪装成功。

### 5.2 `app.database` 契约

`elpis/app/extend/database.js` 导出 `(app) => database`，至少提供：

```js
{
    pool,                         // pg.Pool
    query(text, params),          // pool.query
    getClient(),                  // pool.connect
    healthCheck(),                // SELECT 1，返回 boolean
    close(),                      // pool.end
}
```

- 连接池默认 `max: 10`、`connectionTimeoutMillis: 5000`；
- 监听 `pool.on('error')`，避免空闲连接错误导致进程崩溃；
- 启动时异步执行一次 `SELECT 1`，成功 / 失败都只记录 host、database 和错误 message；
- 不记录 `connectionString`、密码、完整配置对象；
- `app.database` 在请求阶段使用，不能在 service 构造阶段查询数据库。

### 5.3 表与用户

复用 nextJS 的 better-auth 结构：

- `"user"`：`id`、`name`、`email`；
- `"account"`：`userId`、`providerId`、`password`；
- 登录只查 `providerId = 'credential'` 的账号；
- 不创建新表，不执行 migration；
- 演示账号来自 nextJS seed：`admin@blog.local / admin123`；
- 本地库没有账号时，先在 nextJS 项目执行其现有 seed 流程，再验收。

登录查询：

```sql
select u.id, u.name, u.email, a.password
from "user" u
join "account" a on a."userId" = u.id
where a."providerId" = 'credential'
  and lower(u.email) = lower($1)
limit 1
```

### 5.4 密码校验

better-auth 的密码格式为 `salt:key`：

- `salt`：16 字节随机数的 hex；
- `key`：scrypt 结果 hex；
- 参数：N=16384、r=16、p=1、dkLen=64；
- 密码先 `normalize('NFKC')`；
- `maxmem` 至少 `128 * N * r * 2`（约 64 MiB）；
- 使用 `crypto.scrypt` 异步计算，`timingSafeEqual` 比较；
- 格式非法、用户不存在、密码错误都用同一句“邮箱或密码错误”。

## 6. 登录页

- 路由：`/view/login`；
- 入口：`app/pages/login/entry.login.js`；
- 页面：`app/pages/login/login.vue`；
- 字段：邮箱、密码；
- 简单布局：深色背景 + 居中卡片 + 项目 icon，表单使用 Element Plus；
- 样式写在 `login.vue` 的 `<style lang="less" scoped>` 中；
- 不新增静态目录：现有 `koa-static` 已服务 `elpis-demo/app/public`，如需图片放 `app/public/static`；
- 提交时 loading、禁止重复提交、错误提示可见；
- 登录成功读取 `redirect`，回退 `/view/project-list`；
- 页面不写 `localStorage` / `sessionStorage`。

## 7. API

所有 `/api/*` 仍需携带现有 `s_t` / `s_sign` 签名头。

### 7.1 登录

`POST /api/auth/login`

```json
{ "email": "admin@blog.local", "password": "admin123" }
```

成功：

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user-id",
      "email": "admin@blog.local",
      "name": "Admin"
    }
  },
  "metadata": {}
}
```

同时设置 `elpis_auth` Cookie。响应体不返回 JWT。

失败：

| 场景 | code | message |
|---|---:|---|
| 参数缺失/格式错误 | 442 | 参数校验失败 |
| 邮箱或密码错误 | 40101 | 邮箱或密码错误 |
| 数据库异常 | 50000 | 服务器内部错误 |

### 7.2 当前用户

`GET /api/auth/me`，返回 `{ user }`；无会话 `code: 401`。

### 7.3 登出

`POST /api/auth/logout`，清除 Cookie，返回 `{ success: true }`，幂等。

### 7.4 参数

- `email`：5–254 位，简单邮箱格式；
- `password`：8–128 位，不 trim；
- JSON Schema 必须按 `routerSchema[path].post.body` 结构声明。

## 8. 会话、守卫与登出

### 8.1 Cookie / JWT

- Cookie 名：`elpis_auth`；
- JWT 2 小时，`HS256`，包含 `sub`、`email`、`name`；
- `verifyToken` 只验证 JWT，不查数据库；用户被删除后，旧令牌在过期前仍可用（本期接受）。
- `HttpOnly`、`SameSite=Lax`、`Path=/`；
- 生产环境 `Secure`；
- Koa `cookies@0.7.x` 用 `Expires` 表示 2 小时，不强制字面 `Max-Age`；
- 清除 Cookie 使用 `expires: new Date(0)` 和相同 Path / SameSite；
- JWT 密钥：`ELPIS_AUTH_SECRET`；local 可在 service 内兜底，非 local 缺失则启动失败。

### 8.2 页面守卫

- `/view/login`（含尾斜杠）公开；
- 其他 `/view/*` 未登录 302 到 `/view/login?redirect=...`；
- 已登录访问登录页跳回安全目标；
- 所有 `/view/*` 设置 `Cache-Control: no-store`，防止退出后“后退”看到缓存页面；
- `redirect` 只允许站内 `/view/`，拒绝 `//`、协议名、反斜杠和登录页自身。

### 8.3 API 守卫

- 默认保护 `/api/*`；
- 放行 `POST /api/auth/login`、`POST /api/auth/logout`、`/api/body-parser`；
- 未登录返回 `{ success: false, code: 401, message: '未登录或登录已过期' }`，HTTP 200；
- 守卫在现有签名 / 参数 / project 中间件之后执行。

### 8.4 前端登录态

- `curl` 增加 `withCredentials`；
- 收到 `code === 401` 且不在登录页时，跳登录并携带当前路径；
- 登录页请求使用 `skipAuthRedirect`；
- 页头请求 `/api/auth/me` 显示 `name || email`；
- “退出登录”调用 `/api/auth/logout`，成功后跳 `/view/login`，失败留在当前页提示。

## 9. 安全要求

- 密码、数据库连接串、JWT 不进入日志；
- `api-params-verify` 必须深拷贝后脱敏，不能改写 `ctx.request.body`，Ajv `errors` 不能原样打印；
- `elpis-core/loader/config.js` 不再打印完整 `app.config`（包含数据库连接串）；
- 数据库查询必须参数化；
- 登录失败不区分“邮箱不存在”和“密码错误”；
- Cookie 不进入 JS 可读存储，JWT 不进入 URL / 响应体；
- 本期不做限流、验证码、CSRF Token；SameSite=Lax + 现有签名头是当前缓解。

## 10. 改动范围

### 10.1 `elpis-demo`

| 文件 | 类型 | 说明 |
|---|---|---|
| `config/config.default.js` | 修改 | 保留 db 占位 |
| `config/config.local.js` | 修改 | 本地连接串，gitignored |
| `config/config.beta.js` | 修改 | 环境变量连接串 |
| `config/config.prod.js` | 新增 | 环境变量连接串 |
| `app/service/auth.js` | 新增 | 查询用户、校验密码、JWT |
| `app/controller/auth.js` | 新增 | 登录 / 当前用户 / 退出 |
| `app/router/auth.js` | 新增 | `/api/auth/*` |
| `app/router-schema/auth.js` | 新增 | 登录参数校验 |
| `app/middleware/auth.js` | 新增 | 页面 / API 守卫 |
| `app/middleware.js` | 修改 | 注册 auth 中间件 |
| `app/pages/login/entry.login.js` | 新增 | 登录页入口 |
| `app/pages/login/login.vue` | 新增 | 登录页与简单样式 |
| `app/public/static/icon.png` | 新增 | 见 §3.2：基线 `/static/*` 不可访问，复制框架 icon 供登录页使用 |
| `package.json` / lock | 修改 | 增加 `jsonwebtoken` |

### 10.2 `elpis`

| 文件 | 类型 | 说明 |
|---|---|---|
| `app/extend/database.js` | 新增 | `pg.Pool`，挂载 `app.database` |
| `app/middleware/api-params-verify.js` | 修改 | 密码 / Cookie 日志脱敏 |
| `elpis-core/loader/config.js` | 修改 | 移除完整配置日志 |
| `app/pages/common/curl.js` | 修改 | Cookie、401、`skipAuthRedirect` |
| `app/pages/widget/header-container/header-container.vue` | 修改 | 当前用户、退出登录 |

### 10.3 明确不改

- `elpis/app/middleware.js` 的静态目录（现有 `koa-static` 已指向 demo `app/public`）；
- `server.js`、`build.js`、Vite 配置、Dashboard 内核；
- 商品 controller / router / schema / model；
- nextJS 项目的表结构和 seed；
- `"session"` 表。

## 11. 验收

### AC-01 数据库连接

- 本地 PostgreSQL 5432 可连接；
- `blogdb` 中 `"user"` / `"account"` 表存在，演示账号可查到；
- 启动日志出现数据库连接成功，且不包含连接串或密码；
- `app.database.query('select 1')` 可用。

### AC-02 登录页

- `/view/login` 可打开，样式正常，邮箱/密码可输入；
- 空值、格式错误在前端拦截；
- 错误密码显示“邮箱或密码错误”；
- 登录成功回到原 `redirect` 或项目列表。

### AC-03 会话

- 登录响应带 `HttpOnly`、`SameSite=Lax` 的 `elpis_auth`；
- 刷新保持登录；
- 已登录访问 `/view/login` 自动离开；
- JWT 不在响应体、URL、localStorage。

### AC-04 页面与 API 守卫

- 匿名访问 `/view/project-list`、`/view/dashboard...` 被 302 到登录页；
- 匿名调用受保护 API 返回 `code: 401`；
- 删除 Cookie 后触发页面请求，前端回登录页。

### AC-05 登出

- 页头显示当前用户；
- 点击退出后回到登录页；
- 退出后后退/刷新无法查看受保护页面；
- 退出失败时留在当前页并提示。

### AC-06 安全与回归

- 日志中看不到密码、连接串、JWT；
- 数据库错误不会把 SQL / 连接信息返回前端；
- 现有项目列表、Dashboard 商品 CRUD 正常；
- `npm run build:dev` 成功生成 `entry.login.tpl`；
- 框架签名和 `project_key` 行为不变。

## 12. 风险与假设

| 风险 | 处理 |
|---|---|
| 本地 PostgreSQL 尚未启动 | T1 先启动并验证 5432；失败不进入 T2 |
| 本地 `blogdb` 没有 better-auth 表 / 演示账号 | 用 nextJS 现有 seed 初始化后再验收 |
| 线上连接串不可用 | 只验证环境变量读取；不把线上密码写入仓库 |
| 复用 better-auth 表结构 | 不新建表；字段变化需同步本 spec |
| JWT 无法即时吊销 | 2 小时 TTL，退出清 Cookie；用户删除后旧令牌可能存活至过期 |
| 无登录限流 | 本期不做，上线前补 |
| 页头依赖 `/api/auth/me` | 其他复用 `elpis` 的项目也会请求该接口；本期只有 demo，后续改成可配置开关 |
| 页头接口不可用 | 显示“未登录”，不阻塞主体；退出失败留在当前页 |

## 13. 完成定义

1. `tasks.md` T1–T5 完成；
2. `checklist.md` 所有 P0 通过并有证据；
3. AC-01 至 AC-06 可复现；
4. 没有密码、连接串、JWT 进入日志或前端存储；
5. 没有修改 §10.3 的文件；
6. 文档与实现一致。

### 13.1 实施中发现的基线缺陷（不在本次改动范围内）

按 §10.3，商品 `controller / router / schema / model` 与 Dashboard 内核都**不允许改**，
所以下面两个缺陷本次不修，只记录，等范围确认后另开任务：

| ID | 现象 | 证据 | 是否本次引入 |
|---|---|---|---|
| BASE-01 | 商品「删除」在 UI 上报 442：`table-panel.vue` 只发 `{ product_id }`，而 `app/router-schema/business.js` 的 delete 要求 `['product_id','product_key']` | `DELETE /api/project/product {product_id}` → `442`；补上 `product_key` → `success:true` | 否（schema 与 table-panel 均未改动） |
| BASE-02 | 商品「新增 / 修改」抽屉点保存不发请求：`schema-form` 里 `el-input-number` / `el-select` 报 `Invalid prop: type check failed for prop "model"`，表单 `validate()` 返回 false；服务端 `POST/PUT /api/project/product` 正常 | 浏览器控制台 Vue warn；直接调 API 创建/更新均 `success:true` | 否（schema-form 未改动） |

### 13.2 交付结论

- AC-01 ~ AC-06 全部可复现，T1–T4 验收项全通过；
- REG-01/02/03/05/06/07 通过；**REG-04 受 BASE-01 / BASE-02 影响，UI 侧不通过**，
  服务端 CRUD 正常；
- 除 `app/public/static/icon.png`（§3.2 说明）外，实际改动文件与 §10 完全一致。

