/**
 * Agent 实验室项目
 *
 * projKey = lab 由目录名生成。
 * homePage 只写路由相对路径，项目列表会拼上 /view/dashboard；
 * 菜单两项都走已有的 custom 扩展位，不新增 moduleType。
 */
module.exports = {
    name: '项目助手实验室',
    desc: '项目助手对话、工具调用与 Trace 回放',
    homePage: '/agent?proj_key=lab&key=project-assistant-chat',
    menu: [
        {
            key: 'project-assistant-chat',
            name: '项目助手',
            menuType: 'module',
            moduleType: 'custom',
            customConfig: {
                path: '/agent',
            },
            homePage: '/agent?proj_key=lab&key=project-assistant-chat',
            agentConfig: {
                agentName: 'project-assistant',
                apiBase: '/api/ai',
            },
        },
        {
            key: 'agent-trace',
            name: 'Agent Trace',
            menuType: 'module',
            moduleType: 'custom',
            customConfig: {
                path: '/trace',
            },
            homePage: '/trace?proj_key=lab&key=agent-trace',
        },
        {
            key: 'agent-eval',
            name: 'Agent 回归',
            menuType: 'module',
            moduleType: 'custom',
            customConfig: {
                path: '/eval',
            },
            homePage: '/eval?proj_key=lab&key=agent-eval',
        },
    ],
};
