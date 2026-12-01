module.exports = (app) => {
    console.log('elpis-demo加载中间件');

    // 登录态守卫：页面未登录 302 到登录页，接口未登录返回 code 401
    // 注册在这里，执行顺序在 elpis 全局中间件（签名 / 参数 / project_key）之后、router 之前
    app.use(app.middlewares.auth);
}
