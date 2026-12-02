import {
  type CanActivate,
  ConfigService,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  RedirectException,
  Reflector,
} from '@scccccccc/elpis/nest';
import { AuthService } from './auth.service';
import { IS_PUBLIC_KEY } from './public.decorator';

const HOME_PAGE_FALLBACK = '/view/project-list';
const LOGIN_PATH = '/view/login';
const LOGIN_PATHS = new Set([LOGIN_PATH, `${LOGIN_PATH}/`]);

// 这些路径没有 Controller，但要按 1.0 白名单放行（bodyParser 演示接口）
const PUBLIC_PATHS = new Set(['/api/body-parser']);

/**
 * 登录态守卫（AuthModule 里注册为 APP_GUARD）
 *
 * 对照 1.0 elpis-demo/app/middleware/auth.js：
 * - /view/*：未登录 302 到 /view/login?redirect=...；登录页已登录跳回安全目标
 * - /api/*：未登录返回 200 + { success:false, code:401, message }；
 *   login / logout 用 @Public() 放行，body-parser 按 1.0 白名单放行
 * - 静态资源等其它路径不参与
 *
 * cookie 解析只在这一层做，Controller 不再抄 resolveToken。
 */
@Injectable()
export class AuthTokenGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // login / logout 在 Controller 上标 @Public()，这里统一认元数据
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest() as any;
    const res = http.getResponse() as any;
    const path = String(req.path || '');
    const isApi = path === '/api' || path.startsWith('/api/');
    const isPage = path.startsWith('/view/');

    // 静态资源、模板等其它请求不参与登录态判断
    if (!isApi && !isPage) {
      return true;
    }

    // 所有页面禁止缓存：退出后按“后退”不能看到旧的受保护页面
    if (isPage) {
      res.setHeader('Cache-Control', 'no-store');
    }

    const token = parseCookie(
      req.headers && req.headers.cookie,
      this.authService.getCookieName(),
    );

    let user = null;

    if (token) {
      user = this.authService.verifyToken(token);

      if (!user) {
        // 篡改 / 过期 / 格式非法一律当作未登录，同时清掉脏 Cookie
        this.authService.clearAuthCookie(res);
      }
    }

    if (user) {
      req.user = user;
    }

    // ---------------- 页面 ----------------
    if (isPage) {
      if (LOGIN_PATHS.has(path)) {
        // 已登录再访问登录页：直接回到安全目标
        if (user) {
          throw new RedirectException(
            this.resolveSafeRedirect(req.query && req.query.redirect),
          );
        }

        return true;
      }

      if (!user) {
        const target = req.originalUrl || req.url || path;
        throw new RedirectException(
          `${LOGIN_PATH}?redirect=${encodeURIComponent(target)}`,
        );
      }

      return true;
    }

    // ---------------- 接口 ----------------
    // 少数没有 Controller 的 1.0 白名单接口
    if (PUBLIC_PATHS.has(path)) {
      return true;
    }

    if (!user) {
      res.setHeader('Cache-Control', 'no-store');
      throw new HttpException(
        {
          success: false,
          code: 401,
          message: '未登录或登录已过期',
        },
        HttpStatus.OK,
      );
    }

    return true;
  }

  /** 只允许站内 /view/ 回跳，拒绝协议、//、反斜杠、换行和登录页自身 */
  private resolveSafeRedirect(raw: unknown): string {
    const homePage =
      (this.configService.get('homePage') as string) || HOME_PAGE_FALLBACK;

    if (typeof raw !== 'string' || !raw) {
      return homePage;
    }

    const unsafe =
      !raw.startsWith('/view/') ||
      raw.startsWith('//') ||
      raw.includes('\\') ||
      /[\r\n]/.test(raw) ||
      /^[a-z][a-z0-9+.-]*:/i.test(raw) ||
      raw === LOGIN_PATH ||
      raw.startsWith(`${LOGIN_PATH}/`) ||
      raw.startsWith(`${LOGIN_PATH}?`);

    return unsafe ? homePage : raw;
  }
}

function parseCookie(header: unknown, name: string): string | undefined {
  if (typeof header !== 'string' || !header) {
    return undefined;
  }

  for (const part of header.split(';')) {
    const index = part.indexOf('=');

    if (index === -1) {
      continue;
    }

    if (part.slice(0, index).trim() === name) {
      const value = part.slice(index + 1).trim();

      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }

  return undefined;
}
