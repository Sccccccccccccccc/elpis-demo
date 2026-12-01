module.exports = (app) => {
    const baseController = require('@scccccccc/elpis').Controller.Base(app);

    return class AuthController extends baseController {

        /**
         * 登录态相关接口的 service 在请求阶段才取：
         * controller 加载器早于 service 加载器执行，构造时 app.service 还不存在。
         */
        get authService() {
            return this.app.service.auth;
        }

        /**
         * 登录
         * POST /api/auth/login
         *
         * 校验通过后把 JWT 写进 HttpOnly Cookie，响应体只返回安全用户字段，
         * 任何情况下都不把 token 放进 JSON 或 URL。
         *
         * @param {object} ctx 上下文
         */
        async login(ctx) {
            // 登录结果不能被缓存
            ctx.set('Cache-Control', 'no-store');

            const { email, password } = ctx.request.body || {};

            // 兜底：正常情况下 api-params-verify 已经拦掉非法参数
            if (typeof email !== 'string' || typeof password !== 'string') {
                return this.fail(ctx, 442, '参数校验失败');
            }

            const user = await this.authService.verifyCredentials(email, password);

            // 邮箱不存在和密码错误返回同一句提示，不泄露账号是否存在
            if (!user) {
                return this.fail(ctx, 40101, '邮箱或密码错误');
            }

            const token = this.authService.issueToken(user);

            ctx.cookies.set(
                this.authService.getCookieName(),
                token,
                this.authService.getCookieOptions(),
            );

            this.success(ctx, {
                user: this.authService.toSafeUser(user),
            });
        }

        /**
         * 当前登录用户
         * GET /api/auth/me
         *
         * ctx.state.user 由 auth 中间件校验 Cookie 后写入
         *
         * @param {object} ctx 上下文
         */
        async me(ctx) {
            ctx.set('Cache-Control', 'no-store');

            if (!ctx.state.user) {
                return this.fail(ctx, 401, '未登录或登录已过期');
            }

            this.success(ctx, {
                user: this.authService.toSafeUser(ctx.state.user),
            });
        }

        /**
         * 退出登录
         * POST /api/auth/logout
         *
         * 清除 Cookie，重复调用也返回成功（幂等）
         *
         * @param {object} ctx 上下文
         */
        async logout(ctx) {
            ctx.set('Cache-Control', 'no-store');

            ctx.cookies.set(
                this.authService.getCookieName(),
                '',
                this.authService.getClearCookieOptions(),
            );

            this.success(ctx, {});
        }
    };
};
