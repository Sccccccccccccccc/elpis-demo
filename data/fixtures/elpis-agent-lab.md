# Elpis Agent 实验室

Agent 实验室是 elpis-demo 用来验证 AI 链路的内部页面，dashboard 路由固定为 `/view/dashboard/agent`，Trace 回放页的路由是 `/view/dashboard/trace`。

## 页面用途

- 验证 LLM 通路、工具调用、MCP 与 RAG 检索是否在同一条 runtime 上工作。
- 页面左侧的执行时间线按 `steps` 展示每一次 plan / tool / skill / final；最终回答只来自 `output`。
- 完成一次对话后可以复制 `runId`，到 Trace 回放页按 runId 查看完整 steps 与每个 step 的 output。

## 菜单与路由约定

- Agent 实验室是 dashboard 的 custom 页面，只能通过已有的 `moduleType: 'custom'` + `customConfig.path: '/agent'` 扩展位挂到菜单，由 dashboard 的 pathMap 拼成 `/view/dashboard/agent`。
- 不允许为聊天另建 `index.html`、`entry.*.js` 或独立前端工程；页面必须是 dashboard 的子路由。
- Trace 页同理，`customConfig.path` 用 `/trace`，并支持 `?runId=` 直接回放。

## 实验室内部约定

- RAG 文档统一放在 `data/fixtures/`，灌库后向量索引写 `data/vector/`，两者都不进框架仓库。
- 回答内部文档问题时先调用 `retrieve`；命中片段必须引用 docId。检索不到就回答「资料里没有找到」，不要编造。
- 实验室的内部代号是 **Nebula-7**；只有这份 fixture 记录了该代号。
- 关联文档：`project-config-guide.md` 记录 jd 项目的配置契约。
