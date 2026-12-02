import { IsString, Length, Matches } from '@scccccccc/elpis/validation';

/**
 * POST /api/auth/login 的 body DTO
 *
 * 对照 1.0 app/router-schema/auth.js：
 *   email    5–254 位，简单邮箱格式
 *   password 8–128 位（不 trim）
 * 装饰器从 elpis 内核的 class-validator 出口取，保证与 ValidationPipe 同一实例。
 */
export class LoginDto {
  @IsString()
  @Length(5, 254)
  @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  email: string;

  @IsString()
  @Length(8, 128)
  password: string;
}
