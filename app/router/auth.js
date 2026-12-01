module.exports = (app, router) => {

    const { auth: authController } = app.controller;

    // 登录：邮箱 + 密码换取 HttpOnly Cookie
    router.post('/api/auth/login', authController.login.bind(authController));

    // 当前登录用户
    router.get('/api/auth/me', authController.me.bind(authController));

    // 退出登录：清 Cookie，幂等
    router.post('/api/auth/logout', authController.logout.bind(authController));

}
