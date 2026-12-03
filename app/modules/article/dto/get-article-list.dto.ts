import { IsOptional, IsString } from '@scccccccc/elpis/validation';

/**
 * GET /api/project/article/list 的 query DTO
 *
 * page / size 必填（schema-table 固定会带）；
 * 筛选项：标题模糊、状态（-1 为全部）、创建时间区间。
 * dateRange 控件按「字段名 + _start / _end」拆参数，字段名是 created_at。
 */
export class GetArticleListDto {
  @IsString()
  page: string;

  @IsString()
  size: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  created_at_start?: string;

  @IsOptional()
  @IsString()
  created_at_end?: string;
}
