import { Module } from '@scccccccc/elpis/nest';
import { ArticleController } from './article.controller';
import { ArticleService } from './article.service';

/**
 * Article Module
 *
 * 参考 product.module.ts：DatabaseProvider 由框架 ExtendModule（@Global）提供，
 * 这里不需要 import 框架内部 Module。
 */
@Module({
  controllers: [ArticleController],
  providers: [ArticleService],
})
export class ArticleModule {}
