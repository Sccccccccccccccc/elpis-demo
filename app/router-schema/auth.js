module.exports = {
    /**
     * 登录参数校验
     *
     * 结构遵循 router-schema 的 `{ [path]: { [method]: { body / query / headers / params } } }`，
     * 由 api-params-verify 中间件在进入 controller 之前校验。
     */
    '/api/auth/login': {
        post: {
            body: {
                type: 'object',
                properties: {
                    // 5–254 位 + 简单邮箱格式，与前端 login.vue 的校验保持一致
                    email: {
                        type: 'string',
                        minLength: 5,
                        maxLength: 254,
                        pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
                    },
                    // 8–128 位；密码不 trim，前后空格也算有效字符
                    password: {
                        type: 'string',
                        minLength: 8,
                        maxLength: 128,
                    },
                },
                required: ['email', 'password'],
            },
        },
    },
}
