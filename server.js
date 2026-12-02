// Windows 的 npm script 默认走 cmd，`_ENV='local'` 这种 POSIX 前缀不会生效。
// 统一在入口兜底：脚本显式设置的 _ENV / NODE_ENV 优先，否则按 local 启动。
process.env._ENV = process.env._ENV || process.env.NODE_ENV || 'local';

const {
    serverStart,
} = require('@scccccccc/elpis')

const app = serverStart({
    name: 'elpis-demo',
    homePage: '/view/project-list',
})
