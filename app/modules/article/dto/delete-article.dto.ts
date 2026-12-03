import { IsString } from '@scccccccc/elpis/validation';

/**
 * DELETE /api/project/article 的 body DTO
 *
 * table-panel 只发一个主键参数（schema::id），所以这里只校验 id，
 * 不学 business 强制 project_key（那是 BASE-01 的 442 缺陷）。
 */
export class DeleteArticleDto {
  @IsString()
  id: string;
}
