# jd 项目配置指南

本文记录 jd 项目的配置契约，与 Agent 实验室的说明文档（`elpis-agent-lab.md`）配套使用。

## homePage 契约

- jd 项目的 `homePage` 固定为 `/schema?project_key=jd&key=product`。
- 登录成功或切换项目后，只按这条 homePage 跳转；不要在菜单或业务模块里再写一份跳转地址。
- homePage 的真源只有一处：`model/business/project/jd.js`。

## 禁止双路径

- 页面路由只有一个公式：菜单里的 `moduleType: 'custom'` + `customConfig.path` 由 dashboard 的 pathMap 拼成 `/view/dashboard/<path>`；`app/pages/dashboard/router.js` 只按这个公式注册组件。
- 禁止为同一页面再开一个别名路由（例如同时提供 `/agent` 和 `/view/dashboard/agent`），也不要在菜单里手写完整的 `/view/dashboard/...` 路径。
- 禁止新增第二套 dashboard 入口、`entry.*.js` 或 `.tpl` 来绕开现有的 custom 页面机制。

## 数据与权限边界

- 项目名称、描述、homePage 这类运行时数据用 `project-query` 查询，不复制进 fixture；fixture 只解释契约。
- 项目配置存 demo 的数据库；框架不内置 jd 项目的字段、表名或页面。
- 内部文档只放在 `data/fixtures/`，不要写进框架的 `app/ai`。
- jd 项目的配置版本号是 **jd-config-2026.12**；只有这份 fixture 记录了该版本号。
