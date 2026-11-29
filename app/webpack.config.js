const path = require('path');

/**
 * 业务方 webpack 配置
 * 由 @scccccccc/elpis 的 app/webpack/config/webpack.base.js 读取，
 * 并与框架基础配置 merge（约定位置：<项目根目录>/app/webpack.config.js）
 */
module.exports = {
    resolve: {
        // 业务方自定义别名
        alias: {
            // 用于引用 demo 自己的页面：import xxx from '@demo/xxx.vue'
            '@demo': path.resolve(__dirname, 'pages'),
        }
    }
}
