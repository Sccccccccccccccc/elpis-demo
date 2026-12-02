import { SetMetadata } from '@scccccccc/elpis/nest';

/** AuthTokenGuard 读取的「免登录」元数据键 */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * 标记接口无需登录态
 *
 * 只给 login / logout 用；Guard 统一读元数据，
 * 不在 Guard 里再维护一份 /api/auth/login、/api/auth/logout 路径白名单。
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
