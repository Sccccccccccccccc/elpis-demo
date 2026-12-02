import {
  BaseController,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@scccccccc/elpis/nest';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Public } from './public.decorator';

/**
 * 登录相关接口
 *
 * 对照 1.0 app/controller/auth.js：login / me / logout。
 * login / logout 标 @Public()，由 AuthTokenGuard 统一放行；me 需要登录态。
 * 1.0 的 BaseController.success 固定 HTTP 200，Nest 的 @Post 默认 201，
 * 这里显式 @HttpCode(200) 拉回 1.0 行为。
 */
@Controller('api/auth')
export class AuthController extends BaseController {
  constructor(private readonly authService: AuthService) {
    super();
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: any,
  ) {
    const user = await this.authService.verifyCredentials(
      dto.email,
      dto.password,
    );

    if (!user) {
      return this.fail('邮箱或密码错误', 40101);
    }

    this.authService.setAuthCookie(res, this.authService.issueToken(user));

    return this.success({
      user: this.authService.toSafeUser(user),
    });
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@Req() req: any) {
    if (!req.user) {
      return this.fail('未登录或登录已过期', 401);
    }

    return this.success({
      user: this.authService.toSafeUser(req.user),
    });
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  logout(@Res({ passthrough: true }) res: any) {
    this.authService.clearAuthCookie(res);

    return this.success({});
  }
}
