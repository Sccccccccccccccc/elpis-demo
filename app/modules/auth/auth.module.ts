import { APP_GUARD, Module } from '@scccccccc/elpis/nest';
import { UserModule } from '../user/user.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthTokenGuard } from './auth-token.guard';

/**
 * Auth Module
 *
 * UserModule 提供查库能力；AuthTokenGuard 注册为 APP_GUARD，
 * 页面/API 登录态由它统一处理（等价 1.0 的业务 auth 中间件）。
 * 业务 Controller 不需要再写 @UseGuards。
 */
@Module({
  imports: [UserModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthTokenGuard,
    {
      provide: APP_GUARD,
      useExisting: AuthTokenGuard,
    },
  ],
})
export class AuthModule {}
