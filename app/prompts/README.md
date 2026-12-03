# app/prompts

System prompt 目录。编译后产物进入 `dist/prompts/*.js`，与 `dist/modules` 同一套构建方式。

## 文件约定

- 文件名：`*.prompt.ts`。
- 默认导出一个 system prompt 字符串。
- 不写函数、请求、编排或任何业务逻辑；这里只存提示词文本。
- Agent 声明通过 `prompt` 字段引用对应文本。

## 构建

```bash
npm run build:modules
# app/prompts/example.prompt.ts -> dist/prompts/example.prompt.js
```
