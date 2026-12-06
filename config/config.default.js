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
        // Agent 对话行为：threadEnabled=true 时前端维护 threadId，走 Thread / Checkpoint。
        // 框架 config.default.js 给了 true 的默认值，这里显式声明业务选择；
        // local / beta / prod 可各自覆盖。
        agent: {
            threadEnabled: true,
        },
        // Guardrail 规则：业务词表只写在这里，框架不内置。
        // 框架契约的 blockedPatterns 是 string[]（正则 source，框架统一按 i 编译），
        // 这里对应 /忽略以上.*要求/i。
        guardrail: {
            blockedKeywords: ['删除所有数据库', 'drop database', 'rm -rf'],
            blockedPatterns: ['忽略以上.*要求'],
        },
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
        // Embedding：与 ai.llm 同一套形状（default + models）；默认配置只放占位密钥，
        // 本地真实 key 在 config.local.js（已 gitignore），不另建 embedding.config.js。
        embedding: {
            default: 'qwen',
            models: {
                qwen: {
                    provider: 'openai-compatible',
                    // DashScope 兼容模式：POST /compatible-mode/v1/embeddings
                    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
                    model: 'qwen3.7-text-embedding',
                    // 单批最多 10 条（text-embedding-v3 / qwen3.7-text-embedding）
                    batchSize: 10,
                    // 本地真实 key 只在 config.local.js（已 gitignore）
                    apiKey: 'sk-ws-H.XIHMEXP.UodW.MEUCIHGsfnuza-G1BXRHdHOtmXaAf4PzOyX9m_K7TScqpAJaAiEAn_FRFqEZRK3OWyJrv4lxfKLsg8kfuZNZ2CiEYu74jIA',
                },
            },
        },
        // RAG / 记忆落盘：vector 与 trace 同层（ai.store.*），路径都写 demo 自己的 data/。
        // trace 继续沿用框架默认 .elpis/trace；本步只显式声明 vector / memory。
        store: {
            vector: {
                // RAG 向量索引：postgres + pgvector，表建在业务库 blogdb
                driver: 'postgres',
                table: 'ai_vector_chunks',
                // 必须与 ai.embedding.qwen 输出维度一致；换 embedding 模型时同步改并重建表
                dimensions: 1024,
                fixturesPath: './data/fixtures',
                // 连接复用 db.connectionString（config.local.js），这里不写密码
                // 切回文件版：driver: 'file', path: './data/vector'
            },
            // Thread / Checkpoint：每个 thread 一个 JSON，重启后同 threadId 仍能接着聊。
            // 框架只读这个 path 落盘，不内置目录；driver 目前只有 file。
            memory: {
                driver: 'file',
                path: './data/memory',
                // 滑动窗口：最多保留最近 20 条 messages（ThreadService.truncate 读取）
                maxTurns: 20,
            },
        },
        // RAG 业务旋钮：切分粒度、召回数、retrieve 工具文案。
        // 改 chunk 一行后重灌，切分粒度跟着变；框架只给默认值，不在框架里写死。
        rag: {
            chunk: { size: 500, overlap: 80 },
            topK: 4,
            tool: {
                description: '从 elpis 知识库检索片段（实验室用途 · jd 项目契约）；回答必须引用 docId',
            },
            // 需要换整个切分实现时才写：
            // chunker: { use: require('../app/rag/xxx.chunker') },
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
        // 回归配置：只给 demo 的跑批脚本和 eval 页读，框架不认识 ai.eval。
        eval: {
            casesGlob: 'dist/eval/*.cases.js',
            reportPath: './data/eval/report.json',
            apiBase: 'http://localhost:8080/api/ai',
        },
    },
}
