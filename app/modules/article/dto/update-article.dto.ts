import { IsString } from '@scccccccc/elpis/validation';
import { CreateArticleDto } from './create-article.dto';

/**
 * PUT /api/project/article 的 body DTO
 *
 * 字段与新增一致，额外要求主键 id（编辑表单的 mainKey 是 id）。
 */
export class UpdateArticleDto extends CreateArticleDto {
  @IsString()
  id: string;
}
