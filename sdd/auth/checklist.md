# 🔐 用户登录功能 · Checklist

> 项目：`elpis-demo`
> 版本：v2.1（实施后回填）
> 日期：2026-12-01
> 依据：[spec.md](./spec.md) · [tasks.md](./tasks.md)
> 结论：✅ 除 REG-04（基线缺陷）外 P0 全通过

## 使用说明

- 所有条目在实施阶段勾选；`[x]` = 已通过并附证据，`[ ]` = 未通过或未做。
- `[P0]` 必须通过；`[P1]` 可带说明延后。
- 每项附证据：命令输出、截图、日志、Network 记录或 commit。
- 任一 P0 不通过，整体不算完成。

约定：

- `BASE_URL`：`http://localhost:3343`；
- 本地数据库：`localhost:5432/blogdb`（Docker 容器 `elpis-postgres`）；
- 演示账号：`admin@blog.local` / `admin123`；
- 数据库连接串来自 nextJS 项目 `.env`，只放 gitignored 的 `config.local.js`；
- 线上连接串参考 `.env.production.local` 的 `POSTGRES_URL` / `PRISMA_DATABASE_URL`，只放环境变量；
- Dashboard 实际入口是 `/view/dashboard/schema?project_key=jd&key=product`（见 spec §3.2-2/3）；
- 验收截图存放在仓库之外：`..\..\..\.acceptance\shots\`（相对本文件所在目录，即工作区根 `elpis\` 下）。

## 0. 基线

- [x] **PRE-01 [P0]** 已读 `spec.md`、`tasks.md`，确认按 T1–T5 执行。
- [x] **PRE-02 [P0]** `localhost:5432` 正在监听；Docker / 本地 PostgreSQL 已启动。
- [x] **PRE-03 [P0]** `blogdb` 可连接，`"user"` / `"account"` 表存在。
- [x] **PRE-04 [P0]** 演示账号可查到：`admin@blog.local`，`providerId = 'credential'`。
- [x] **PRE-05 [P0]** 已记录当前 git 状态；除 `sdd/` 外无未提交改动。
- [x] **PRE-06 [P0]** `@scccccccc/elpis` 仍指向本地框架。
- [x] **PRE-07 [P0]** 基线页面可打开：`/view/project-list`、`/view/dashboard?project_key=business&key=product`。
- [x] **PRE-08 [P0]** 记录基线日志格式，便于对照脱敏。
- [x] **PRE-09 [P1]** 准备普通窗口 + 无痕窗口。

### 基线证据

| 项 | 记录 |
|---|---|
| 分支 / HEAD | `elpis2.0` / demo `17f2886`、elpis `046e6a9` |
| PostgreSQL / 库 | Docker `elpis-postgres`（`postgres:latest`，`5432:5432`），库 `blogdb`；`prisma migrate deploy` + `prisma db seed` 建表与账号（6 张表：user/account/session/verification/post/post…） |
| Node / npm | node v24.11.1 / npm 11.6.3 |
| 开始时间 | 2026-12-01 21:47 |

基线证据原文：

```text
$ git -C elpis-demo status --short          # 实施前
 M config/config.beta.js
 M config/config.default.js
?? sdd/

$ curl -D - http://localhost:3343/view/project-list
HTTP/1.1 200 OK

$ curl -D - http://localhost:3343/static/icon.png
HTTP/1.1 302 Found
Location: /view/project-list          # 基线 /static/* 不可访问，见 spec §3.2-1

基线启动日志（脱敏前）：
app.config { name: 'elpis-demo-local', db: {}, desc: 'desc' } NODE_ENV local
```

- [x] PRE-07 说明：两个地址都返回 200。`/view/dashboard?...` 只有服务端 200，
  前端路由没有该 path（基线即如此，见 spec §3.2-2），实际回归用 `/view/dashboard/schema?project_key=jd&key=product`。

## 1. T1 · 数据库连接

- [x] **T1-01 [P0]** `elpis/app/extend/database.js` 已新增，导出挂载为 `app.database`。
- [x] **T1-02 [P0]** `config.default.js` 只有 `db` 占位 / 默认池参数，无真实连接串。
- [x] **T1-03 [P0]** `config.local.js` 有本地 `db.connectionString`，且 `git check-ignore` 确认被忽略。
- [x] **T1-04 [P0]** `config.beta.js` 和 `config.prod.js` 只通过 `POSTGRES_URL` / `PRISMA_DATABASE_URL` / `DATABASE_URL` 读取连接串。
- [x] **T1-05 [P0]** `config.prod.js` 已新增；`NODE_ENV=production` 能找到它。
- [x] **T1-06 [P0]** `app.database` 暴露 `pool`、`query`、`getClient`、`healthCheck`、`close`，并监听 `pool.on('error')`。
- [x] **T1-07 [P0]** 启动时执行 `SELECT 1`，日志出现连接成功；不因 `app.logger` 尚未加载而报错。
- [x] **T1-08 [P0]** 启动日志不含 `postgres://`、密码、完整 `app.config`。
- [x] **T1-09 [P0]** `elpis-core/loader/config.js` 不再打印完整配置。
- [x] **T1-10 [P0]** 非 local 缺连接串时启动失败，不静默使用空配置。
- [x] **T1-11 [P0]** 数据库断开时错误信息不含连接串；登录返回 50000。
- [x] **T1-12 [P0]** 参数校验日志中的密码 / Cookie / `s_sign` 已脱敏，请求体未被改写。
- [x] **T1-13 [P0]** 参数校验失败日志不打印 Ajv 原始 errors（不含 `data` 中的密码）。
- [ ] **T1-14 [P1]** 用线上 `POSTGRES_URL` 在受控环境测试连接（不打印 URL）。**未做**：不接触线上库。

### T1 证据

```powershell
Test-NetConnection localhost -Port 5432      # True
git check-ignore -v config\config.local.js   # .gitignore:2:config.local.js
npm run dev
```

`app.database` 契约（独立脚本，PORT=3399 起一个临时实例后调用）：

```text
CHECK app.database keys = close,enabled,getClient,healthCheck,pool,query
CHECK typeof pool.query  = function
CHECK query(select 1)    = [{"ok":1}]
CHECK healthCheck()      = true
CHECK getClient()        = Client
CHECK user table rows    = 1
CHECK close()            = ok
```

启动日志（脱敏后）：

```text
[config] 配置加载完成 env=local keys=name,db,desc
[database] 数据库连接成功（host=localhost port=5432 database=blogdb）
```

非 local 缺连接串（`NODE_ENV=production`，无环境变量）：

```text
[config] 配置加载完成 env=production keys=name,db,desc
RESULT: 启动被阻止 -> [database] 缺少数据库连接串：请通过 POSTGRES_URL / PRISMA_DATABASE_URL / DATABASE_URL 环境变量注入
```

数据库断开（`docker stop elpis-postgres` 后重启服务，服务仍能启动）：

```text
elpis-core is running at http://0.0.0.0:3343
[database] 数据库连接失败（host=localhost port=5432 database=blogdb）：ECONNREFUSED
```

脱敏与不改写请求体：

```text
POST /api/body-parser  {"password":"p@ssw0rd-SECRET"}
  -> 控制器收到 received.password = "p@ssw0rd-SECRET"   （证明未被原地改写）
  -> 日志 body: { password: '[REDACTED]' }
  -> 日志 headers: s_sign: '[REDACTED]', cookie: '[REDACTED]'

422/442 校验失败日志：
[API POST /api/auth/login] 参数校验失败 [
  { instancePath: undefined, keyword: 'required',
    message: "should have required property 'password'", params: { missingProperty: 'password' } }
]                                              （无 data、无原始请求体）
```

| 项 | 证据 |
|---|---|
| 5432 | `Test-NetConnection` → `True` |
| 连接成功日志 | `[database] 数据库连接成功（host=localhost port=5432 database=blogdb）` |
| 配置忽略 | `.gitignore:2:config.local.js` |
| 无敏感日志 | 会话日志 grep：`admin123`=0、`postgres://`=0、`123456`=0、JWT(`eyJ…`)=0、`[REDACTED]`=55 |

## 2. T2 · 登录页与样式

- [x] **T2-01 [P0]** `app/pages/login/entry.login.js` 和 `login.vue` 已创建。
- [x] **T2-02 [P0]** 重启 `npm run build:dev` 后生成 `app/public/dist/entry.login.tpl`。
- [x] **T2-03 [P0]** `/view/login` 可打开，无 404 / 编译错误。
- [x] **T2-04 [P0]** 页面为简单居中卡片，深色主题，桌面和窄屏不横向滚动。
- [x] **T2-05 [P0]** 邮箱、密码、登录按钮可用；密码掩码。
- [x] **T2-06 [P0]** 空值 / 非法邮箱 / 短密码在前端被拦截，不发请求。
- [x] **T2-07 [P0]** 提交时按钮 loading，不能重复提交。
- [x] **T2-08 [P0]** 页面不展示演示密码。
- [x] **T2-09 [P0]** 登录页不写 localStorage / sessionStorage。
- [x] **T2-10 [P0]** `elpis/app/middleware.js` 未修改；`/static/icon.png` 仍可访问。
- [x] **T2-11 [P1]** 错误提示有可读文本和 `role="alert"`。
- [x] **T2-12 [P1]** 320px / 768px / 1440px 宽度下布局正常。

### T2 证据

构建产物：

```text
app/public/dist/entry.login.tpl   1386 bytes
  <script type="module" src="http://127.0.0.1:9002/app/pages/login/entry.login.js"></script>
```

CDP 实测（无头 Chrome + DevTools Protocol）：

```text
01 页面渲染： { title: 'elpis-demo', cardTitle: 'Elpis 管理平台',
               hasEmail: true, hasPassword: true, hasButton: true,
               logoLoaded: true, logoUrl: '/static/icon.png',
               viewportOverflow: { scrollWidth: 1440, clientWidth: 1440, overflow: false },
               storage: { local: [], session: [] } }

02 空值提交 -> 校验错误： [ '请输入邮箱', '请输入密码' ]   是否发出登录请求： 0
   是否有可读错误区 role=alert： true
03 非法邮箱/短密码 -> 校验错误： [ '请输入正确的邮箱格式', '密码长度需为 8–128 位' ]   请求数： 0
04 邮箱过短 -> 校验错误： [ '邮箱长度需为 5–254 位', '密码长度需为 8–128 位' ]   请求数： 0
05 密码 129 位 -> 校验错误： [ '密码长度需为 8–128 位' ]   请求数： 0
06 宽度 320px -> 横向溢出： { scrollWidth: 320, clientWidth: 320, overflow: false }
06 宽度 768px -> 横向溢出： { scrollWidth: 768, clientWidth: 768, overflow: false }
07 localStorage / sessionStorage： { local: [], session: [] }

T2-05/07/08 补充实测（网络降到 3s 延迟，连点 3 次登录）：
T2-08 页面文本含 admin123 : false
T2-05 密码框类型        : password
T2-07 按钮 loading 状态   : { cls: '... is-disabled is-loading login-submit', disabled: true, text: '登录中…' }
T2-07 期间登录请求次数    : 1          （重复点击被 loading 拦住）
最终路径                 : /view/project-list
```

| 项 | 证据 |
|---|---|
| 页面截图 | `..\..\..\.acceptance\shots\t2-login-1440.png` / `t2-login-768.png` / `t2-login-320.png` / `t2-login-empty.png` / `t2-login-invalid.png` |
| 表单校验 | 上面的 02–05 四组用例，全部 0 次请求 |
| 构建产物 | `entry.login.tpl`，入口指向 `app/pages/login/entry.login.js` |
| 静态资源 | `/static/icon.png` → `200 image/png`（复制 icon 实现，见 spec §3.2-1；`elpis/app/middleware.js` 未改） |

## 3. T3 · 登录 API

- [x] **T3-01 [P0]** `jsonwebtoken` 是 demo 的直接依赖，`npm ls` 正常。
- [x] **T3-02 [P0]** `app.service.auth`、`app.controller.auth`、路由、schema 已加载。
- [x] **T3-03 [P0]** auth service 构造函数不读 `app.database` / `app.config`；请求方法中使用 `app.database`。
- [x] **T3-04 [P0]** SQL 使用参数化查询，字段为 `"user"` + `"account"`，只查 `providerId = 'credential'`。
- [x] **T3-05 [P0]** better-auth 密码校验参数正确：`salt:key`、N=16384、r=16、p=1、64 字节、NFKC。
- [x] **T3-06 [P0]** 正确账号登录返回 `success: true`，只含安全用户字段。
- [x] **T3-07 [P0]** 响应带 `Set-Cookie: elpis_auth=...`，响应体无 JWT。
- [x] **T3-08 [P0]** Cookie 含 `HttpOnly`、`SameSite=Lax`、`Path=/`，有效期约 2 小时。
- [x] **T3-09 [P0]** 错误密码 / 不存在邮箱都返回 40101 和“邮箱或密码错误”。
- [x] **T3-10 [P0]** 缺邮箱、非法邮箱、短密码返回 442。
- [x] **T3-11 [P0]** 无签名头请求被 445 拦截。
- [x] **T3-12 [P0]** `logout` 清除 Cookie，未登录调用也幂等成功。
- [x] **T3-13 [P0]** 数据库异常返回 50000，不返回 SQL / 连接串。
- [x] **T3-14 [P0]** 登录 / 退出 / me 响应带 `Cache-Control: no-store`。
- [x] **T3-15 [P0]** 日志不含密码、JWT、连接串。
- [x] **T3-16 [P1]** 用户不存在时也执行等成本哈希校验（降低时序差异）。

> T3-13：数据库异常的 50000 由框架 `error-handler.js` 兜底，返回体固定
> `{ success:false, code:50000, message:'服务器内部错误' }`，不回传 SQL。
> T3-14：442 已补 `no-store`；445 由 `api-sign-verify.js` 产生，该文件不在 §10.2 允许范围内，未改。

### T3 证据

`npm ls`：

```text
elpis-demo@1.0.0
+-- @scccccccc/elpis@1.0.0 extraneous -> .\..\elpis
+-- jsonwebtoken@9.0.3
`-- nodemon@3.1.14
```

实测（Node fetch + 签名头）：

```text
--- 1. 正确登录 admin@blog.local / admin123 ---
http status : 200
body        : {"success":true,"data":{"user":{"id":"cmx4r6efa0qjcgn11el61iba6","email":"admin@blog.local","name":"Admin"}},"metadata":{}}
cache-control: no-store
set-cookie  : elpis_auth=eyJ...; path=/; expires=Tue, 01 Dec 2026 16:07:51 GMT; samesite=lax; httponly
JWT payload : {"sub":"cmx4r6efa0qjcgn11el61iba6","email":"admin@blog.local","name":"Admin","iat":...,"exp":...}
JWT 有效期(秒) : 7200
响应体含 JWT   : false
Cookie 属性    : path=/ | expires=... (+2h) | samesite=lax | httponly

--- 2. 错误密码 ---   {"success":false,"message":"邮箱或密码错误","code":40101}
--- 3. 不存在邮箱 --- {"success":false,"message":"邮箱或密码错误","code":40101}
--- 4. 缺密码 ---     {"success":false,"message":"参数校验失败","code":442}   cache-control: no-store
--- 5. 非法邮箱 ---   {"success":false,"message":"参数校验失败","code":442}
--- 6. 短密码 ---     {"success":false,"message":"参数校验失败","code":442}
--- 7. 无签名头 ---   {"success":false,"message":"签名错误","code":445}
--- 8. /api/auth/me（无 Cookie）--- {"success":false,"code":401,"message":"未登录或登录已过期"}
--- 9. /api/auth/me（带 Cookie）--- {"success":true,"data":{"user":{...}}}
--- 10. 登出 ---  {"success":true,...}  set-cookie: elpis_auth=; expires=Thu, 01 Jan 1970 ...
--- 11. 未登录调用登出（幂等）--- {"success":true,...}
--- 12. 大小写不敏感邮箱（ADMIN@Blog.Local）--- success:true
```

密码哈希参数与 better-auth 对齐（对照 `@better-auth/utils/dist/password.node.mjs`）：
`scrypt(password.normalize('NFKC'), salt(hex 串), 64, { N:16384, r:16, p:1, maxmem:128*N*r*2 })`，
`timingSafeEqual` 比较；数据库里现存的哈希长度 161 = 32(hex salt) + 1 + 128(hex key)。

| 场景 | code | 结果 | 证据 |
|---|---:|---|---|
| 正确登录 | – | `success:true` + `Set-Cookie elpis_auth` | 上面第 1 组 |
| 错误密码 | 40101 | 与不存在邮箱同文案 | 第 2 组 |
| 不存在邮箱 | 40101 | 同文案 | 第 3 组 |
| 缺密码 | 442 | 参数校验失败 | 第 4 组 |
| 非法邮箱 | 442 | 参数校验失败 | 第 5 组 |
| 短密码 | 442 | 参数校验失败 | 第 6 组 |
| 无签名 | 445 | 签名错误 | 第 7 组 |
| 登出 | – | 清 Cookie、幂等 | 第 10/11 组 |

## 4. T4 · 登录校验与登出

- [x] **T4-01 [P0]** auth middleware 工厂不取 `app.service.auth`；请求处理时再取。
- [x] **T4-02 [P0]** `/view/login`（含尾斜杠）公开。
- [x] **T4-03 [P0]** 匿名访问 `/view/project-list` 返回 302，Location 指向 `/view/login`。
- [x] **T4-04 [P0]** 匿名访问 Dashboard 返回 302，`redirect` 保留路径和 query。
- [x] **T4-05 [P0]** 页面响应带 `Cache-Control: no-store`。
- [x] **T4-06 [P0]** 已登录访问 `/view/login` 自动跳回项目列表 / 安全目标。
- [x] **T4-07 [P0]** 无 Cookie 的受保护 API 返回 `code: 401`，HTTP 200。
- [x] **T4-08 [P0]** login / logout / body-parser 不被 401 拦截；其他 API 默认拦截。
- [x] **T4-09 [P0]** `redirect` 拒绝 `//evil.example`、`https://evil.example`、`/view/login`、反斜杠。
- [x] **T4-10 [P0]** `curl` 带 Cookie（`withCredentials`）。
- [x] **T4-11 [P0]** 收到 401 时跳登录；登录页（含尾斜杠）不跳。
- [x] **T4-12 [P0]** 40101 用服务端 message 提示，不跳转。
- [x] **T4-13 [P0]** 页头显示 `Admin` / `admin@blog.local`，不再写死 `admin`。
- [x] **T4-14 [P0]** 退出成功回登录页；退出后刷新 / 后退无法查看受保护页面。
- [x] **T4-15 [P0]** 退出失败留在当前页并提示。
- [x] **T4-16 [P0]** 项目切换、Dashboard 菜单不因页头改动失效。
- [x] **T4-17 [P1]** 退出按钮请求中禁用，避免重复提交。

### T4 证据

服务端：

```text
1. GET /view/project-list
   status=302 location=/view/login?redirect=%2Fview%2Fproject-list   cache-control=no-store
2. GET /view/dashboard?project_key=business&key=product
   status=302 location=/view/login?redirect=%2Fview%2Fdashboard%3Fproject_key%3Dbusiness%26key%3Dproduct   no-store
3. GET /view/login           status=200  no-store
4. GET /view/login/          status=200  no-store
5. GET /api/project/product/list（无 Cookie）
   status=200 body={"success":false,"code":401,"message":"未登录或登录已过期"}  no-store
6. POST /api/body-parser（白名单）    status=200 body={"success":true,...}
7. POST /api/auth/logout（白名单）     status=200 body={"success":true,...}
8. GET /view/login（已登录）        status=302 location=/view/project-list
9. GET /view/login?redirect=…dashboard… status=302 location=/view/dashboard?project_key=business
13. GET /view/project-list（篡改 JWT）  status=302 → 登录页（无 500）
15. GET /view/project-list（乱码 Cookie）status=302 → 登录页（无 500）
16. 退出后 GET /view/project-list      status=302 → 登录页
```

redirect 安全（已登录访问登录页时）：

```text
redirect="//evil.example"        -> 302 /view/project-list
redirect="https://evil.example"  -> 302 /view/project-list
redirect="/view/login"           -> 302 /view/project-list
redirect="/view/login?x=1"       -> 302 /view/project-list
redirect="/view\project-list"    -> 302 /view/project-list
redirect="javascript:alert(1)"   -> 302 /view/project-list
redirect="/view/dashboard?project_key=business&key=product" -> 302 原样回跳
```

> `/view//evil.example` 会原样 302，但目标是本站路径（以 `/view/` 开头，非协议相对地址），
> 不会离开 origin，因此不算开放重定向。

浏览器（CDP）：

```text
1. 匿名访问 /view/project-list -> /view/login?redirect=%2Fview%2Fproject-list
2. 登录页 md5 是否可用: function
   错误密码提示: [ '邮箱或密码错误' ]   是否仍在登录页: /view/login   页面错误区文本: 邮箱或密码错误
3. 登录成功 -> /view/project-list
4. 页头用户名: Admin   页头是否还有写死的 admin: false
5. Cookie: name=elpis_auth httpOnly=true secure=false sameSite=Lax path=/
   document.cookie 是否可见: (空)   localStorage: [] | sessionStorage: []
6. 刷新后路径: /view/project-list | 页头: Admin
7. 已登录访问 /view/login -> /view/project-list
8. Dashboard 页头用户名: Admin
9. 菜单项: [ '退出登录' ]  -> 退出后路径: /view/login   Cookie 是否已清除: true
10. 退出后按后退 -> /view/login?redirect=%2Fview%2Fproject-list

A. Dashboard 上删除 Cookie 后点搜索 -> /view/login?redirect=%2Fview%2Fdashboard%2Fschema%3Fproject_key%3Djd%26key%3Dproduct
B. 阻断 /api/auth/logout 后点退出 -> 仍在 /view/project-list，提示: ["退出失败，请稍后重试"]
```

| 场景 | 期望 | 实际 | 证据 |
|---|---|---|---|
| 匿名项目列表 | 302 登录 | 302 `/view/login?redirect=%2Fview%2Fproject-list` | 上面第 1 条 |
| 匿名 Dashboard | 302 登录 | 302，redirect 含完整 path+query | 上面第 2 条 |
| 登录后刷新 | 保持 | 保持，页头仍 `Admin` | 浏览器第 6 条 |
| 删除 Cookie 请求 | 401 跳登录 | Dashboard 点搜索 → 跳登录且带 redirect | 浏览器 A |
| 退出 | 登录页 | `/view/login`，Cookie 清除 | 浏览器第 9 条 |
| 非法 redirect | 站内回退 | 全部回退 `/view/project-list` | redirect 安全用例 |
| 退出失败 | 停留 + 提示 | 停留并提示“退出失败，请稍后重试” | 浏览器 B |

## 5. T5 · 安全、回归与签字

### 5.1 安全

- [x] **SEC-01 [P0]** Cookie `HttpOnly`，`document.cookie` 看不到 `elpis_auth`。
- [x] **SEC-02 [P0]** Cookie `SameSite=Lax`、`Path=/`，约 2 小时过期。
- [x] **SEC-03 [P0]** 生产 `Secure` 逻辑存在（静态检查或环境验证）。
- [x] **SEC-04 [P0]** JWT 不在 URL、响应体、localStorage、sessionStorage。
- [x] **SEC-05 [P0]** 可提交文件中没有连接串、数据库密码；演示密码只允许出现在 `sdd/` 文档和验收命令里。
- [x] **SEC-06 [P0]** 日志中无密码、连接串、JWT、Cookie 原值。
- [x] **SEC-07 [P0]** 参数日志脱敏使用副本，登录仍能成功。
- [x] **SEC-08 [P0]** 登录失败不区分邮箱不存在 / 密码错误。
- [x] **SEC-09 [P0]** 开放重定向被拦截。
- [x] **SEC-10 [P0]** 篡改 Cookie 后刷新回登录页，不产生 500。
- [x] **SEC-11 [P1]** 记录未做限流 / 验证码 / 令牌即时吊销的残余风险。

证据：

```text
SEC-01/02  CDP: httpOnly=true sameSite=Lax path=/ ; document.cookie = ''
SEC-03     service/auth.js: getCookieOptions().secure = app.env.isProd()
SEC-05     grep 全仓库（排除 node_modules / config.local.js / dist）：
             postgres:// 命中仅 spec.md 的占位示例
             admin123 命中仅 sdd/auth/spec.md、sdd/auth/tasks.md、sdd/auth/checklist.md
           git check-ignore -v config/config.local.js -> .gitignore:2:config.local.js
SEC-06     会话日志 grep 计数：admin123=0, postgres://=0, 123456=0, eyJ…=0, [REDACTED]=55
SEC-07     POST /api/body-parser 回显 password 仍为明文 -> 未被改写；同一次登录返回 40101/success 正常
SEC-08     第 2、3 组返回完全相同的 code/message
SEC-10     篡改 JWT / 乱码 Cookie -> 302 登录页，无 500
```

### 5.2 回归

- [x] **REG-01 [P0]** 项目列表模型 / 项目卡片正常。
- [x] **REG-02 [P0]** Dashboard 项目名、菜单正常。
- [x] **REG-03 [P0]** 商品列表、搜索、分页正常。
- [ ] **REG-04 [P0]** 新增、编辑、删除商品正常。**UI 侧不通过**，见下方说明。
- [x] **REG-05 [P0]** 接口签名、`project_key` 行为不变。
- [x] **REG-06 [P0]** 构建产物 `entry.project-list.tpl`、`entry.dashboard.tpl`、`entry.login.tpl` 都在。
- [x] **REG-07 [P0]** Console 无未捕获异常，Network 无意外 500。
- [x] **REG-08 [P1]** 深色主题、页头布局无明显错位。

REG-04 说明（**基线缺陷，非本次引入**，详见 spec §13.1）：

```text
UI：新增商品 -> 点提交无请求；console: Invalid prop: type check failed for prop "model". Expected Number ...
UI：删除商品 -> code 442（只发 product_id，schema 要求 product_id + product_key）
服务端直调：
  create  {"status":200,"body":"{\"success\":true,...}"}
  update  {"status":200,"body":"{\"success\":true,...}"}
  delete  {"success":false,"message":"参数校验失败","code":442}      # 缺 product_key
  delete+key {"success":true,...}                                   # 补上即成功
  list    {"success":true,"data":[...]}
```

涉及文件 `elpis/app/pages/.../table-panel.vue`、`schema-form`、`elpis-demo/app/router-schema/business.js`
均在 spec §10.3「明确不改」范围内，本次不动，需另开任务确认范围后再修。

REG-01/02/03 证据：

```text
项目列表：3 个电商项目卡片 + 2 个课程项目卡片，页头 Admin
Dashboard：/view/dashboard/schema?project_key=jd&key=product
  文本包含：狗东11 / 商品管理 / 订单管理 / 客户管理 / 店铺设置 / 店铺资质 / Admin / 商品名称 / 价格 / 库存 / 状态 / 搜索 / 重置 / 新增商品
  /api 响应：model_list 200, project/list 200, project 200, product_enum/list 200, product/list 200
商品列表：3 行（jd苹果 / 香蕉 / 橙子），搜索、重置、分页按钮可用，console 无未捕获异常
```

REG-06 证据：

```text
entry.dashboard.tpl      1460
entry.login.tpl          1386
entry.project-list.tpl   1400
```

### 5.3 最终检查

- [x] **DONE-01 [P0]** 实际修改文件与 `spec.md` §10 一致，无越界。
- [x] **DONE-02 [P0]** 所有 P0 已勾选并附证据。
- [x] **DONE-03 [P0]** P1 未完成项有说明。
- [x] **DONE-04 [P0]** 文档与实现一致。
- [x] **DONE-05 [P0]** `git diff --check` 通过。
- [x] **DONE-06 [P0]** 已记录残余风险。

DONE 说明：

- DONE-01：除 spec §3.2-1 说明的 `app/public/static/icon.png` 外，改动文件与 §10.1 / §10.2 逐一对应；
  `elpis/app/middleware.js`、`server.js`、`build.js`、Vite 配置、商品 controller/router/schema/model 均未改。
- DONE-02：P0 中 **REG-04** 未通过（基线缺陷 BASE-01 / BASE-02，非本次引入，超出允许改动范围）。
- DONE-05：两仓库 `git diff --check` 退出码 0。
- 残余风险：
  1. 未做登录限流 / 验证码 / CSRF Token；靠 SameSite=Lax + 签名头缓解；
  2. JWT 无即时吊销，用户删除后旧令牌最长存活 2 小时；
  3. 页头依赖 `/api/auth/me`，其它复用 `elpis` 的项目也会请求；本期只有 demo；
  4. 445（签名错误）响应没有 `Cache-Control: no-store`，因 `api-sign-verify.js` 不在允许改动范围；
  5. BASE-01 / BASE-02 商品 CRUD 基线缺陷待另开任务；
  6. 本地数据库是 Docker 容器 `elpis-postgres`，数据随容器删除丢失，需重新 `prisma migrate + seed`。

### 签字

| 角色 | 姓名 | 日期 | 结论 |
|---|---|---|---|
| 实施人 | lead | 2026-12-01 | 除 REG-04（基线缺陷）外可交付 |
| 复核人 |  |  | 待人工复核 |
| 备注 |  |  | 需就 BASE-01 / BASE-02 是否放开改动范围做决策 |

## 附录 · 常用命令

```powershell
cd C:\Users\WWW11\Desktop\learn\my-fullstack-journey\elpis\elpis-demo

# 数据库（Docker）
docker start elpis-postgres
docker exec elpis-postgres psql -U postgres -d blogdb -c "\dt"

# 前端 / 服务
npm run build:dev        # Vite dev server，顺带生成 app/public/dist/*.tpl
npm run dev              # 3343

git check-ignore -v config\config.local.js
git status --short
git diff --stat
git diff --check

# 验收请求
curl.exe -s -D - -o NUL "http://localhost:3343/view/project-list"
curl.exe -s -D - -o NUL "http://localhost:3343/view/dashboard/schema?project_key=jd&key=product"
```
