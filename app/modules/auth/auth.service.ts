import { ConfigService, Injectable } from '@scccccccc/elpis/nest';
import { randomBytes, scrypt, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';
import {
  type CredentialUserRow,
  type SafeUser,
  UserService,
} from '../user/user.service';

const COOKIE_NAME = 'elpis_auth';
const TOKEN_TTL_SECONDS = 2 * 60 * 60;

// local 环境的兜底密钥：只用于本机开发，非 local 必须显式配置 ELPIS_AUTH_SECRET
const LOCAL_FALLBACK_SECRET = 'elpis-demo-local-only-secret';

// better-auth 的 scrypt 参数，必须和它保持一致，否则已有密码全部验不过
const SCRYPT_PARAMS = {
  N: 16384,
  r: 16,
  p: 1,
  dkLen: 64,
};

// maxmem 至少 128 * N * r，取 2 倍留余量（约 64 MiB）
const SCRYPT_MAXMEM = 128 * SCRYPT_PARAMS.N * SCRYPT_PARAMS.r * 2;

/**
 * 登录服务
 *
 * 对照 1.0 app/service/auth.js：查库 + better-auth scrypt 验密 + JWT + Cookie。
 * 数据库在请求阶段通过 DatabaseProvider 使用，不在构造函数里连库。
 */
@Injectable()
export class AuthService {
  private readonly secret: string;

  constructor(
    private readonly userService: UserService,
    private readonly configService: ConfigService,
  ) {
    const secret =
      process.env.ELPIS_AUTH_SECRET ||
      (this.configService.isLocal() ? LOCAL_FALLBACK_SECRET : '');

    if (!secret) {
      throw new Error(
        '[auth] 缺少 ELPIS_AUTH_SECRET：非 local 环境必须通过环境变量注入 JWT 签名密钥',
      );
    }

    this.secret = secret;
  }

  /**
   * 邮箱 + 密码校验
   *
   * 用户不存在 / 密码错误 / 哈希格式非法都返回 null，
   * 由 controller 统一转成「邮箱或密码错误」，不区分具体原因。
   */
  async verifyCredentials(
    email: string,
    password: string,
  ): Promise<SafeUser | null> {
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email ||
      !password
    ) {
      return null;
    }

    const row = await this.userService.findCredentialUser(email);

    if (!row) {
      // 用户不存在也跑一遍等成本哈希，降低「邮箱是否存在」的时序差异
      await this.equalizeTiming(password);
      return null;
    }

    const passed = await this.verifyPassword(password, row.password);

    return passed ? this.userService.toSafeUser(row) : null;
  }

  /** 签发 JWT（HS256，2 小时） */
  issueToken(user: SafeUser): string {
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

  /** 验证 JWT，只验签名和有效期，不查数据库 */
  verifyToken(token: string): SafeUser | null {
    if (!token || typeof token !== 'string') {
      return null;
    }

    try {
      const payload = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
      }) as { sub?: string; email?: string; name?: string };

      if (!payload || typeof payload !== 'object' || !payload.sub) {
        return null;
      }

      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
      };
    } catch {
      return null;
    }
  }

  toSafeUser(user: CredentialUserRow | SafeUser | null): SafeUser | null {
    return this.userService.toSafeUser(user);
  }

  getCookieName(): string {
    return COOKIE_NAME;
  }

  getCookieOptions(): Record<string, unknown> {
    return {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: this.configService.isProduction(),
      expires: new Date(Date.now() + TOKEN_TTL_SECONDS * 1000),
    };
  }

  getClearCookieOptions(): Record<string, unknown> {
    return {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: this.configService.isProduction(),
      expires: new Date(0),
    };
  }

  setAuthCookie(res: any, token: string): void {
    res.cookie(this.getCookieName(), token, this.getCookieOptions());
  }

  clearAuthCookie(res: any): void {
    res.cookie(this.getCookieName(), '', this.getClearCookieOptions());
  }

  /** better-auth 的 scrypt：salt 是 hex 字符串，直接当盐用 */
  private scrypt(password: string, salt: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(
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

  /** 校验 better-auth 的 `salt:key` 密码哈希 */
  private async verifyPassword(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    if (typeof storedHash !== 'string') {
      return false;
    }

    const [salt, key] = storedHash.split(':');

    if (!salt || !key || !/^[0-9a-f]+$/i.test(key)) {
      return false;
    }

    const expected = Buffer.from(key, 'hex');

    if (expected.length !== SCRYPT_PARAMS.dkLen) {
      return false;
    }

    let actual: Buffer;

    try {
      actual = await this.scrypt(password, salt);
    } catch {
      return false;
    }

    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  /** 用户不存在时也执行一次等成本哈希 */
  private async equalizeTiming(password: string): Promise<void> {
    try {
      await this.scrypt(password, randomBytes(16).toString('hex'));
    } catch {
      // 只用于耗时对齐，失败忽略
    }
  }
}
