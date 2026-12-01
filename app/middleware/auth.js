/**
 * 登录态守卫
 *
 * 注册位置在 elpis 全局中间件之后、router 之前，
 * 所以签名校验 / 参数校验 / project_key 都已经跑过了。
 *
 * 两种诉求：
 *   - 页面（/view/*）：未登录 302 到登录页，并把当前地址放进 redirect
 *   - 接口（/api/*）：未登录返回 code 401，HTTP 仍为 200（保持现有前端约定）
 *
 * 注意：工厂函数里不能取 app.service.auth —— service 加载器比 middleware 加载器晚，
 * 这里只在请求处理阶段取。
 *
 * @param {object} app Koa 实例
 */

const HOME_PAGE_FALLBACK = '/view/project-list';
const LOGIN_PATH = '/view/login';

// 登录页自身（含尾斜杠）公开
const LOGIN_PATHS = new Set([LOGIN_PATH, `${LOGIN_PATH}/`]);

// 这些接口不需要登录态
const API_WHITELIST = new Set([
    '/api/auth/login',
    '/api/auth/logout',
    // 页面上的 bodyParser 演示接口
    '/api/body-parser',
]);

module.exports = (app) => {

    // 默认落地页沿用 server.js 里的 homePage 配置
    const homePage = (app.options && app.options.homePage) || HOME_PAGE_FALLBACK;

    /**
     * 校验并返回安全的站内跳转地址
     *
     * 只接受 `/view/` 开头的站内路径，拒绝：
     *   - `//evil.example`（协议相对地址，会跳出站外）
     *   - `https://evil.example` 这类带协议名的绝对地址
     *   - 反斜杠（浏览器会把 \ 当成 /）
     *   - 登录页自身（避免自己跳自己）
     *   - 换行符（防响应头注入）
     *
     * @param {*} raw 原始 redirect 参数
     * @returns {string} 安全的跳转地址
     */
    function resolveSafeRedirect(raw) {
        if (typeof raw !== 'string' || !raw) {
            return homePage;
        }

        const unsafe = !raw.startsWith('/view/')
            || raw.startsWith('//')
            || raw.includes('\\')
            || /[\r\n]/.test(raw)
            || /^[a-z][a-z0-9+.-]*:/i.test(raw)
            || raw === LOGIN_PATH
            || raw.startsWith(`${LOGIN_PATH}/`)
            || raw.startsWith(`${LOGIN_PATH}?`);

        return unsafe ? homePage : raw;
    }

    return async function auth(ctx, next) {
        const { path } = ctx;
        const isApi = path === '/api' || path.startsWith('/api/');
        const isPage = path.startsWith('/view/');

        // 静态资源、模板等其它请求不参与登录态判断
        if (!isApi && !isPage) {
            return next();
        }

        // 所有页面都禁止缓存：退出后按“后退”不能看到旧的受保护页面
        if (isPage) {
            ctx.set('Cache-Control', 'no-store');
        }

        const authService = app.service.auth;
        const cookieName = authService.getCookieName();
        const token = ctx.cookies.get(cookieName);

        let user = null;

        if (token) {
            try {
                user = authService.verifyToken(token);
            } catch (e) {
                // 篡改 / 过期 / 格式非法一律当作未登录，不能冒 500
                user = null;
            }

            if (!user) {
                // 无效令牌顺手清掉，避免浏览器一直带着脏 Cookie
                ctx.cookies.set(cookieName, '', authService.getClearCookieOptions());
            }
        }

        if (user) {
            ctx.state.user = user;
        }

        // ---------------- 页面 ----------------
        if (isPage) {
            if (LOGIN_PATHS.has(path)) {
                // 已登录再访问登录页：直接回到安全目标
                if (user) {
                    return ctx.redirect(resolveSafeRedirect(ctx.query.redirect));
                }
                return next();
            }

            if (!user) {
                // 保留原始路径 + query，登录后能回到原处
                return ctx.redirect(`${LOGIN_PATH}?redirect=${encodeURIComponent(ctx.url)}`);
            }

            return next();
        }

        // ---------------- 接口 ----------------
        if (API_WHITELIST.has(path)) {
            return next();
        }

        if (!user) {
            ctx.set('Cache-Control', 'no-store');
            ctx.status = 200;
            ctx.body = {
                success: false,
                code: 401,
                message: '未登录或登录已过期',
            };
            return;
        }

        return next();
    };
};
