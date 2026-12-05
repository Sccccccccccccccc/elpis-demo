const { LocalProvider } = require('../dist/llm-providers/local.provider');
const { MockProvider } = require('../dist/llm-providers/mock.provider');

// Windows 的 npx 是 .cmd，框架的 stdio spawn 不经过 shell，需要 cmd /c 包一层；
// POSIX 继续直接执行 npx。
const isWindows = process.platform === 'win32';

module.exports = {
    name: 'elpis-demo',
    // 业务时区：文章列表的「创建时间」区间按本地自然日筛选（见 sdd/article/plan.md §5）
    timezone: 'Asia/Shanghai',
    // 数据库配置
    db: {
        // 这里只放连接池默认值，不放真实连接串：
        //   - 本地连接串写在 config.local.js（已被 .gitignore 忽略）
        //   - beta / production 只从环境变量读取
        // 注意 config loader 是浅合并，环境配置里的 db 会整体覆盖这里的 db，
        // 所以 elpis/app/extend/database.js 里也内置了同一份默认值兜底。
        pool: {
            max: 10,
            connectionTimeoutMillis: 5000,
            idleTimeoutMillis: 10000,
        },
    },
    // AI 模型选型：这里是 ai.llm 形状的唯一真源；环境配置如需覆盖，
    // 沿用同一套结构，apiKey 写在每个 model 里（默认配置只放占位）。
    ai: {
        llm: {
            default: 'qwen',
            models: {
                qwen: {
                    provider: 'openai-compatible',
                    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
                    model: 'qwen-plus',
                    apiKey: 'xxxx',
                },
                deepseek: {
                    provider: 'openai-compatible',
                    baseURL: 'https://api.deepseek.com/v1',
                    model: 'deepseek-chat',
                    apiKey: 'xxxx',
                },
                mock: {
                    use: MockProvider,
                },
                local: {
                    use: LocalProvider,
                },
            },
        },
        // MCP：本地拉起 filesystem server；allowed 根是项目根 `.`，
        // 所以用户说「data 目录」时模型应传 path: 'data'，不是 data/data。
        mcp: {
            enabled: true,
            servers: [
                {
                    name: 'filesystem',
                    // allowed 根仍是项目根 `.`，Windows 只是多一层 cmd /c
                    command: isWindows ? 'cmd' : 'npx',
                    args: isWindows
                        ? ['/d', '/s', '/c', 'npx', '-y', '@modelcontextprotocol/server-filesystem', '.']
                        : ['-y', '@modelcontextprotocol/server-filesystem', '.'],
                },
            ],
        },
    },
}
