# app/skills

业务 Skill 目录。编译后产物进入 `dist/skills/*.js`，与 `dist/modules` 同一套构建方式。

## 文件约定

- 文件名：`*.skill.ts`，一个文件一个 Skill。
- 默认导出 `SkillDefinition`，类型从框架包引：
  `@scccccccc/elpis/app/ai/skill/skill.interface`
- 必填字段：`name` / `description` / `inputSchema` / `execute(input, ctx)`。
- `execute` 的两个参数必须显式标注类型，禁止隐式 any：
  `execute(input: unknown, ctx: SkillContext): Promise<unknown>`。
- 只放 Skill 的声明与执行入口；编排、轮次、重试由框架 runtime 负责。

> 包名说明：当前工作区的框架包名是 `@scccccccc/elpis`（`node_modules` 里 junction 到 `../elpis`），
> 施工单里的 `@fsiaonma/elpis` 在当前依赖中不存在，示例按实际包名书写。
> 如果框架发布 scope 改成 `@fsiaonma/elpis`，只需替换 import 的包名。

## 构建

```bash
npm run build:modules
# app/skills/example.skill.ts -> dist/skills/example.skill.js
```
