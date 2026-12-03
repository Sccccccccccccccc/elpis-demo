import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from '@scccccccc/elpis/validation';

/** article.status 的三态，与表 CHECK 约束一致 */
export const ARTICLE_STATUS = ['draft', 'published', 'archived'] as const;

/**
 * POST /api/project/article 的 body DTO
 *
 * title 必填且不超过 200（表里是 varchar(200)）；
 * content / status / summary / slug 可选，status 只认三态。
 */
export class CreateArticleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  // 全是空白的标题也算空标题，service 会 trim，这里先拦掉
  @Matches(/\S/)
  title: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsIn(ARTICLE_STATUS)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  summary?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  slug?: string;
}
