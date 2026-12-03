# app/agents

业务 Agent 目录。编译后产物进入 `dist/agents/*.js`，与 `dist/modules` 同一套构建方式。

## 文件约定

- 文件名：`*.agent.ts`，一个文件一个 Agent。
- 默认导出 `AgentDefinition`，类型从框架包引：
  `@scccccccc/elpis/app/ai/agent/agent.interface`
- 必填字段：`name` / `skills` / `tools` / `prompt`；可选字段：`model`。
- 只做声明：用哪些 Skill、哪些 Tool、system prompt 是什么。
- 不写 `run` / `execute` / 任何执行逻辑；执行由框架 runtime 负责。

> 包名说明：当前工作区的框架包名是 `@scccccccc/elpis`（`node_modules` 里 junction 到 `../elpis`），
> 施工单里的 `@fsiaonma/elpis` 在当前依赖中不存在，示例按实际包名书写。
> 如果框架发布 scope 改成 `@fsiaonma/elpis`，只需替换 import 的包名。

## 构建

```bash
npm run build:modules
# app/agents/example.agent.ts -> dist/agents/example.agent.js
```
