import { IsString } from '@scccccccc/elpis/validation';

/**
 * GET /api/project/article 的 query DTO
 *
 * 编辑 / 详情抽屉用 mainKey = id 拉整行数据。
 */
export class GetArticleDto {
  @IsString()
  id: string;
}
