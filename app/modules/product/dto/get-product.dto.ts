import { IsString } from '@scccccccc/elpis/validation';

/**
 * GET /api/project/product 的 query DTO
 *
 * 由 ProductController 的 @Query() 挂载。
 * 对照 1.0 elpis-demo/app/router-schema/business.js：product_id 必填字符串。
 */
export class GetProductDto {
  @IsString()
  product_id: string;
}
