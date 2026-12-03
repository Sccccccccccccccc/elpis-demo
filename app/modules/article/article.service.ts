import {
  ConfigService,
  DatabaseProvider,
  Injectable,
} from '@scccccccc/elpis/nest';

/** 状态三态，与 article.status 的 CHECK 约束一致 */
export const ARTICLE_STATUS = ['draft', 'published', 'archived'] as const;

export type ArticleStatus = (typeof ARTICLE_STATUS)[number];

/** GET /api/project/article/list 的 query，值一律是字符串 */
export interface ArticleListQuery {
  page?: string;
  size?: string;
  title?: string;
  status?: string;
  created_at_start?: string;
  created_at_end?: string;
}

/** 列表列：只查表格需要的列，不含正文 */
export interface ArticleListRow {
  id: string;
  title: string;
  status: string;
  author_id: string | null;
  created_at: string;
  updated_at: string;
}

/** 详情 / 编辑：返回整行，正文给编辑表单回显 */
export interface ArticleDetailRow extends ArticleListRow {
  slug: string | null;
  summary: string | null;
  content: string;
  content_format: string;
  category: string | null;
  tags: string[];
  version: number;
  published_at: string | null;
}

export interface ArticleInput {
  title?: string;
  content?: string;
  status?: string;
  summary?: string;
  slug?: string;
}

export interface ArticleUpdateInput extends ArticleInput {
  id?: string;
}

export interface ArticleListResult {
  list: ArticleListRow[];
  metadata: {
    total: number;
    page: number;
    size: number;
  };
}

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

/** 业务时区：筛选按「本地自然日」算，默认东八区（可用 config.timezone 覆盖） */
const DEFAULT_TIMEZONE = 'Asia/Shanghai';

/** 空串归一成 null，避免 slug 唯一索引把空串也当成一个值 */
function normalizeNullable(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeStatus(value: unknown): ArticleStatus {
  return ARTICLE_STATUS.includes(value as ArticleStatus)
    ? (value as ArticleStatus)
    : 'draft';
}

/**
 * 文章服务
 *
 * 表 article 不设 project 维度，project_key 只是归属校验（全局拦截器负责 446），
 * 所以这里的方法不接收 projKey。SQL 全部参数化，日志不打印正文。
 */
@Injectable()
export class ArticleService {
  constructor(
    private readonly database: DatabaseProvider,
    private readonly configService: ConfigService,
  ) {}

  /**
   * 列表：SQL 分页 + 标题模糊 + 状态 + 创建时间区间
   *
   * count 与数据用同一套 where，保证 metadata.total 与筛选一致。
   */
  async getList(query: ArticleListQuery): Promise<ArticleListResult> {
    const page = Math.max(1, Number(query.page) || 1);
    const size = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Number(query.size) || DEFAULT_PAGE_SIZE),
    );
    const offset = (page - 1) * size;
    const { whereSql, params } = this.buildListWhere(query);

    const rows = await this.database.query<ArticleListRow>(
      `select id, title, status, author_id, created_at, updated_at
         from article
         ${whereSql}
        order by created_at desc, id desc
        limit ? offset ?`,
      [...params, size, offset],
    );

    const countRows = await this.database.query<{ total: number }>(
      `select count(*)::int as total from article ${whereSql}`,
      params,
    );

    return {
      list: rows,
      metadata: {
        total: countRows[0]?.total ?? 0,
        page,
        size,
      },
    };
  }

  /** 详情：整行返回，content 给编辑 / 详情抽屉回显 */
  async get(id: string): Promise<ArticleDetailRow | null> {
    const rows = await this.database.query<ArticleDetailRow>(
      `select id, title, slug, summary, content, content_format, category,
              tags, status, version, author_id, published_at, created_at, updated_at
         from article
        where id = ?`,
      [id],
    );

    return rows[0] ?? null;
  }

  /** 新增：author_id 取当前登录用户；发布态写 published_at */
  async create(
    input: ArticleInput,
    authorId?: string,
  ): Promise<ArticleListRow | null> {
    const status = normalizeStatus(input.status);

    const rows = await this.database.query<ArticleListRow>(
      `insert into article (title, content, status, summary, slug, author_id, published_at)
       values (?, ?, ?, ?, ?, ?, case when ? = 'published' then now() else null end)
       returning id, title, status, author_id, created_at, updated_at`,
      [
        String(input.title ?? '').trim(),
        typeof input.content === 'string' ? input.content : '',
        status,
        normalizeNullable(input.summary),
        normalizeNullable(input.slug),
        authorId ?? null,
        status,
      ],
    );

    return rows[0] ?? null;
  }

  /**
   * 更新：显式 now() + version + 1（plan §5）
   *
   * content / summary / slug 用 coalesce，未传的字段保持原值，
   * 避免编辑表单没带某个预留字段时被清空。
   */
  async update(input: ArticleUpdateInput): Promise<ArticleListRow | null> {
    const status = normalizeStatus(input.status);

    const rows = await this.database.query<ArticleListRow>(
      `update article
          set title = ?,
              content = coalesce(?::text, content),
              status = ?,
              summary = coalesce(?::varchar, summary),
              slug = coalesce(?::varchar, slug),
              updated_at = now(),
              version = version + 1,
              published_at = case
                when ? = 'published' and published_at is null then now()
                else published_at
              end
        where id = ?
        returning id, title, status, author_id, published_at, created_at, updated_at`,
      [
        String(input.title ?? '').trim(),
        typeof input.content === 'string' ? input.content : null,
        status,
        normalizeNullable(input.summary),
        normalizeNullable(input.slug),
        status,
        input.id ?? '',
      ],
    );

    return rows[0] ?? null;
  }

  /** 删除：只按主键删，返回被删的 id */
  async remove(id: string): Promise<{ id: string } | null> {
    const rows = await this.database.query<{ id: string }>(
      'delete from article where id = ? returning id',
      [id],
    );

    return rows[0] ?? null;
  }

  /** 列表 where 子句：动态拼接条件，值全部走参数绑定 */
  private buildListWhere(query: ArticleListQuery): {
    whereSql: string;
    params: unknown[];
  } {
    const conditions: string[] = [];
    const params: unknown[] = [];

    const title = typeof query.title === 'string' ? query.title.trim() : '';

    if (title) {
      params.push(`%${title}%`);
      conditions.push('title ilike ?');
    }

    // 沿用商品的约定：-1 表示「全部」
    if (query.status && query.status !== '-1') {
      params.push(query.status);
      conditions.push('status = ?');
    }

    // dateRange 前端拆成 created_at_start / created_at_end（'YYYY-MM-DD'）。
    // timestamptz 存的是 UTC，日期按业务时区的自然日换算成瞬时再比较，
    // 保证「今天」= 用户本地今天，而不是数据库容器时区的今天。
    if (query.created_at_start) {
      params.push(query.created_at_start, this.getTimezone());
      conditions.push('created_at >= (?::date)::timestamp at time zone ?');
    }

    if (query.created_at_end) {
      params.push(query.created_at_end, this.getTimezone());
      conditions.push('created_at < ((?::date + 1)::timestamp at time zone ?)');
    }

    return {
      whereSql: conditions.length ? `where ${conditions.join(' and ')}` : '',
      params,
    };
  }

  /** config.timezone 没配时用默认业务时区 */
  private getTimezone(): string {
    const timezone = this.configService.get('timezone');

    return typeof timezone === 'string' && timezone.trim()
      ? timezone.trim()
      : DEFAULT_TIMEZONE;
  }
}
