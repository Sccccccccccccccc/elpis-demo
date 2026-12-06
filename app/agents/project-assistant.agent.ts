import type { AgentDefinition } from '@scccccccc/elpis/app/ai/agent/agent.interface';

/**
 * 项目助手：纯声明 Agent
 *
 * skills / tools 按注册表里的名字引用：project-query 查真实项目配置，
 * service-invoke 由 runtime 用来调已注册 Service，retrieve 查 data/fixtures
 * 灌好的知识库，list_directory 来自 MCP filesystem server。prompt 走 promptFile，
 * 不写 model，跟随 ai.llm.default。
 */
const projectAssistantAgent: AgentDefinition = {
  name: 'project-assistant',
  skills: ['project-query'],
  tools: ['service-invoke', 'retrieve', 'list_directory', 'write_file'],
  // 运行期扫的是 dist/agents/*.agent.js，这里指向编译后的 prompt 模块
  promptFile: '../prompts/project-assistant.prompt.js',
};

export default projectAssistantAgent;
