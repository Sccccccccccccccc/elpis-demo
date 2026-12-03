-- 文章管理 · 建表脚本（幂等，可重复执行）
--
-- 依据：sdd/article/plan.md §2。只建 article 表，不碰 nextJS 博客的 post 表。
-- 执行方式：npm run db:init（scripts/db-init.js 按 ; 切分后逐条执行）。
-- 回滚：drop table if exists article;
--
-- 注意：脚本按分号切分，这里只写普通 DDL，不写函数 / 触发器 / DO $$。

create table if not exists article (
    id             text primary key default gen_random_uuid()::text,
    title          varchar(200) not null,
    slug           varchar(200),
    summary        varchar(500),
    content        text not null default '',
    content_format varchar(16) not null default 'markdown',
    category       varchar(64),
    tags           text[] not null default '{}',
    status         varchar(16) not null default 'draft'
                     check (status in ('draft', 'published', 'archived')),
    version        integer not null default 1,
    author_id      text references "user"(id) on delete set null,
    published_at   timestamptz,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now()
);

create unique index if not exists article_slug_uidx on article (slug) where slug is not null;

create index if not exists article_status_idx on article (status);

create index if not exists article_created_at_idx on article (created_at desc);
