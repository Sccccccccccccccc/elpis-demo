const crypto = require('crypto');
const jwt = require('jsonwebtoken');

/**
 * 登录相关服务
 *
 * 加载时机很关键：service 加载器在 config / extend 之前执行，
 * 所以构造函数里 **不能** 碰 app.config / app.database，只能依赖
 * process.env 和 app.env（app.env 在启动最早期就已注入）。
 * 数据库查询统一放在请求方法里，通过 app.database 使用。
 */

// better-auth 的 scrypt 参数，必须和它保持一致，否则已有密码全部验不过
const SCRYPT_PARAMS = {
    N: 16384,
    r: 16,
    p: 1,
    dkLen: 64,
};

// maxmem 至少 128 * N * r，取 2 倍留余量（约 64 MiB）
const SCRYPT_MAXMEM = 128 * SCRYPT_PARAMS.N * SCRYPT_PARAMS.r * 2;

// 登录 Cookie
const COOKIE_NAME = 'elpis_auth';
const TOKEN_TTL_SECONDS = 2 * 60 * 60;

// local 环境的兜底密钥：只用于本机开发，非 local 必须显式配置 ELPIS_AUTH_SECRET
const LOCAL_FALLBACK_SECRET = 'elpis-demo-local-only-secret';

// 复用 nextJS / better-auth 的表结构，只查 credential 账号
const FIND_USER_SQL = `
    select u.id, u.name, u.email, a.password
    from "user" u
    join "account" a on a."userId" = u.id
    where a."providerId" = 'credential'
      and lower(u.email) = lower($1)
    limit 1
`;

module.exports = (app) => class AuthService {

    constructor() {
        this.app = app;

        // 只做密钥校验：此时 app.config 还没加载
        const isLocal = !!(app.env && app.env.isLocal());
        const secret = process.env.ELPIS_AUTH_SECRET || (isLocal ? LOCAL_FALLBACK_SECRET : '');

        if (!secret) {
            throw new Error(
                '[auth] 缺少 ELPIS_AUTH_SECRET：非 local 环境必须通过环境变量注入 JWT 签名密钥',
            );
        }

        this.secret = secret;
    }

    /**
     * 把密码按 better-auth 的方式算一遍 scrypt
     *
     * @param {string} password 明文密码
     * @param {string} salt hex 字符串（better-auth 直接把 hex 串当 salt 用，不是解码后的字节）
     * @returns {Promise<Buffer>} 派生密钥
     */
    scrypt(password, salt) {
        return new Promise((resolve, reject) => {
            crypto.scrypt(
                String(password).normalize('NFKC'),
                salt,
                SCRYPT_PARAMS.dkLen,
                {
                    N: SCRYPT_PARAMS.N,
                    r: SCRYPT_PARAMS.r,
                    p: SCRYPT_PARAMS.p,
                    maxmem: SCRYPT_MAXMEM,
                },
                (err, key) => (err ? reject(err) : resolve(key)),
            );
        });
    }

    /**
     * 校验 better-auth 的 `salt:key` 密码哈希
     *
     * @param {string} password 明文密码
     * @param {string} storedHash 数据库里的 password 列
     * @returns {Promise<boolean>} 是否匹配
     */
    async verifyPassword(password, storedHash) {
        if (typeof storedHash !== 'string') {
            return false;
        }

        const [salt, key] = storedHash.split(':');

        // 格式非法直接判定失败，后续统一返回同一句错误提示
        if (!salt || !key || !/^[0-9a-f]+$/i.test(key)) {
            return false;
        }

        const expected = Buffer.from(key, 'hex');

        if (expected.length !== SCRYPT_PARAMS.dkLen) {
            return false;
        }

        let actual;

        try {
            actual = await this.scrypt(password, salt);
        } catch (e) {
            return false;
        }

        return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
    }

    /**
     * 用户不存在时也跑一遍等成本的哈希，减少「邮箱是否存在」的时序差异
     *
     * @param {string} password 明文密码
     * @returns {Promise<void>}
     */
    async equalizeTiming(password) {
        try {
            await this.scrypt(password, crypto.randomBytes(16).toString('hex'));
        } catch (e) {
            // 忽略：这里只是为了耗时对齐
        }
    }

    /**
     * 邮箱 + 密码校验
     *
     * 用户不存在 / 密码错误 / 哈希格式非法 都返回 null，
     * 由 controller 统一转成「邮箱或密码错误」，不区分具体原因。
     *
     * @param {string} email 邮箱
     * @param {string} password 明文密码
     * @returns {Promise<object|null>} 命中的用户
     */
    async verifyCredentials(email, password) {
        if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
            return null;
        }

        // 参数化查询，禁止拼接 SQL
        const result = await this.app.database.query(FIND_USER_SQL, [email]);
        const row = result && result.rows && result.rows[0];

        if (!row) {
            await this.equalizeTiming(password);
            return null;
        }

        const passed = await this.verifyPassword(password, row.password);

        if (!passed) {
            return null;
        }

        return {
            id: row.id,
            email: row.email,
            name: row.name,
        };
    }

    /**
     * 只暴露安全字段，避免把 password 之类的列带到响应里
     *
     * @param {object} user 用户
     * @returns {object|null} 安全用户
     */
    toSafeUser(user) {
        if (!user) {
            return null;
        }

        return {
            id: user.id,
            email: user.email,
            name: user.name,
        };
    }

    /**
     * 签发 JWT（HS256，2 小时）
     *
     * @param {object} user 用户
     * @returns {string} token
     */
    issueToken(user) {
        return jwt.sign(
            {
                sub: String(user.id),
                email: user.email,
                name: user.name,
            },
            this.secret,
            {
                algorithm: 'HS256',
                expiresIn: TOKEN_TTL_SECONDS,
            },
        );
    }

    /**
     * 验证 JWT，只验签名和有效期，不查数据库
     *
     * @param {string} token token
     * @returns {object|null} { id, email, name }
     */
    verifyToken(token) {
        if (!token || typeof token !== 'string') {
            return null;
        }

        try {
            const payload = jwt.verify(token, this.secret, { algorithms: ['HS256'] });

            if (!payload || typeof payload !== 'object' || !payload.sub) {
                return null;
            }

            return {
                id: payload.sub,
                email: payload.email,
                name: payload.name,
            };
        } catch (e) {
            // 过期、篡改、格式非法一律当作未登录
            return null;
        }
    }

    /**
     * Cookie 名称
     * @returns {string} cookie 名
     */
    getCookieName() {
        return COOKIE_NAME;
    }

    /**
     * 写入登录 Cookie 的选项
     *
     * koa 的 cookies@0.7.x 传 expires 会序列化成 Expires（2 小时后），
     * 和 JWT 的过期时间保持一致。
     *
     * @returns {object} cookie 选项
     */
    getCookieOptions() {
        return {
            httpOnly: true,
            sameSite: 'lax',
            path: '/',
            secure: !!(this.app.env && this.app.env.isProd()),
            expires: new Date(Date.now() + TOKEN_TTL_SECONDS * 1000),
        };
    }

    /**
     * 清除登录 Cookie 的选项（Path / SameSite 必须与写入时一致）
     *
     * @returns {object} cookie 选项
     */
    getClearCookieOptions() {
        return {
            httpOnly: true,
            sameSite: 'lax',
            path: '/',
            secure: !!(this.app.env && this.app.env.isProd()),
            expires: new Date(0),
        };
    }
};
