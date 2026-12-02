import { DatabaseProvider, Injectable } from '@scccccccc/elpis/nest';
import { StatusProvider } from './status.provider';

export interface SafeUser {
  id: string;
  email: string;
  name: string;
}

export interface CredentialUserRow extends SafeUser {
  password: string;
  /** 软删状态；better-auth 的 user 表没有该列时保持 undefined，按正常处理 */
  status?: number;
}

/**
 * 复用 nextJS / better-auth 的表结构，只查 credential 账号。
 * SQL 用 ? 占位，由框架 DatabaseProvider.query 走参数化查询。
 */
const FIND_USER_SQL = `
    select u.id, u.name, u.email, a.password
    from "user" u
    join "account" a on a."userId" = u.id
    where a."providerId" = 'credential'
      and lower(u.email) = lower(?)
    limit 1
`;

@Injectable()
export class UserService {
  constructor(
    private readonly database: DatabaseProvider,
    private readonly statusProvider: StatusProvider,
  ) {}

  async findCredentialUser(email: string): Promise<CredentialUserRow | null> {
    const rows = await this.database.query<CredentialUserRow>(FIND_USER_SQL, [
      email,
    ]);

    const row = rows[0] ?? null;

    // 1.0 的软删口径：DELETE 状态不再参与登录。
    // 当前 SQL 未取 status 时视为正常，兼容 better-auth 的 user 表。
    if (row && row.status === this.statusProvider.DELETE) {
      return null;
    }

    return row;
  }

  toSafeUser(user: CredentialUserRow | SafeUser | null): SafeUser | null {
    if (!user) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
    };
  }
}
