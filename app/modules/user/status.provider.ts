import { Injectable } from '@scccccccc/elpis/nest';

/**
 * 用户状态
 *
 * 对照 1.0 app/extend/status.js：NORMAL 正常，DELETE 软删除。
 * 放到 demo 的 UserModule 里，不塞进框架；UserService 注入后使用，
 * 避免把 1 / -1 这类魔法值散落在 SQL 和业务判断里。
 */
@Injectable()
export class StatusProvider {
  readonly NORMAL = 1;
  readonly DELETE = -1;
}
