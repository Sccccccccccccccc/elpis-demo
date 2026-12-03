#!/usr/bin/env node
/**
 * 数据库初始化脚本
 *
 * 对照 sdd/article/plan.md §3.2：
 *   - 从仓库根运行，_ENV 默认 local，和运行时共用 ConfigService 的合并顺序
 *     （框架默认 ← 业务 default ← 环境覆盖），不新增数据库依赖；
 *   - 读取 db/migrations/001_article.sql，按 ; 切分后逐条执行；
 *   - 跑完打印 article 的列与索引，并做一次自检（14 列 / 3 个显式索引）；
 *   - 结束时销毁连接池，避免脚本挂住。
 *
 * 用法：npm run db:init
 * 幂等：SQL 全部 if not exists，重复执行不报错。
 */
process.env._ENV = process.env._ENV || process.env.NODE_ENV || 'local';

const fs = require('fs');
const path = require('path');
const { ConfigService, DatabaseProvider } = require('@scccccccc/elpis/nest');

const MIGRATION_FILE = path.resolve(__dirname, '..', 'db', 'migrations', '001_article.sql');

// plan §2 的验收口径
const EXPECTED_COLUMN_COUNT = 14;
const EXPECTED_INDEXES = [
  'article_slug_uidx',
  'article_status_idx',
  'article_created_at_idx',
];

/** 去掉 -- 行注释后按分号切分，空语句丢弃 */
function splitStatements(sql) {
  return sql
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function main() {
  const configService = new ConfigService({});
  const db = new DatabaseProvider(configService);

  if (!db.db) {
    throw new Error(
      '[db:init] 未配置数据库连接：检查 config/config.local.js 的 db.connectionString',
    );
  }

  const sql = fs.readFileSync(MIGRATION_FILE, 'utf8');
  const statements = splitStatements(sql);

  console.log(
    `[db:init] env=${process.env._ENV}，迁移文件 ${path.relative(process.cwd(), MIGRATION_FILE)}`,
  );
  console.log(`[db:init] 共 ${statements.length} 条语句`);

  try {
    for (let index = 0; index < statements.length; index += 1) {
      await db.query(statements[index]);
      console.log(
        `[db:init] ${String(index + 1).padStart(2, '0')}/${statements.length} ok`,
      );
    }

    const columns = await db.query(
      `select column_name, data_type, is_nullable, column_default
         from information_schema.columns
        where table_schema = 'public' and table_name = 'article'
        order by ordinal_position`,
    );

    console.log(`\n[db:init] article 列（${columns.length} 列）：`);
    for (const column of columns) {
      const nullable = column.is_nullable === 'YES' ? 'null' : 'not null';
      const defaultValue =
        column.column_default === null ? '' : ` default ${column.column_default}`;
      console.log(
        `  ${String(column.column_name).padEnd(16)} ${String(column.data_type).padEnd(26)} ${nullable}${defaultValue}`,
      );
    }

    const indexes = await db.query(
      `select indexname, indexdef
         from pg_indexes
        where schemaname = 'public' and tablename = 'article'
        order by indexname`,
    );
    const explicitIndexes = indexes.filter(
      (item) => item.indexname !== 'article_pkey',
    );

    console.log(`\n[db:init] article 索引（主键 1 个 + 显式 ${explicitIndexes.length} 个）：`);
    for (const index of indexes) {
      console.log(`  ${index.indexname}`);
      console.log(`      ${index.indexdef}`);
    }

    const articleCount = await db.query(
      'select count(*)::int as total from article',
    );
    const postCount = await db.query('select count(*)::int as total from post');

    console.log('\n[db:init] 数据量：');
    console.log(`  article ${articleCount[0]?.total ?? 0} 行`);
    console.log(`  post    ${postCount[0]?.total ?? 0} 行（本脚本不碰 post）`);

    const problems = [];

    if (columns.length !== EXPECTED_COLUMN_COUNT) {
      problems.push(`article 列数 ${columns.length}，期望 ${EXPECTED_COLUMN_COUNT}`);
    }

    const explicitNames = explicitIndexes.map((item) => item.indexname).sort();
    if (
      explicitNames.length !== EXPECTED_INDEXES.length ||
      explicitNames.join(',') !== [...EXPECTED_INDEXES].sort().join(',')
    ) {
      problems.push(
        `显式索引 [${explicitNames.join(', ')}]，期望 [${EXPECTED_INDEXES.join(', ')}]`,
      );
    }

    console.log('\n[db:init] 自检：');
    console.log(
      `  ${columns.length === EXPECTED_COLUMN_COUNT ? 'OK  ' : 'FAIL'} article 列数 = ${columns.length}`,
    );
    console.log(
      `  ${explicitNames.length === EXPECTED_INDEXES.length ? 'OK  ' : 'FAIL'} 显式索引 = ${explicitNames.length}`,
    );

    if (problems.length) {
      throw new Error(`[db:init] 自检未通过：${problems.join('；')}`);
    }
  } finally {
    // 销毁连接池，脚本才能正常退出
    await db.db.destroy();
  }
}

main().catch((error) => {
  console.error(
    '[db:init] 执行失败：',
    error && error.message ? error.message : error,
  );
  process.exitCode = 1;
});
