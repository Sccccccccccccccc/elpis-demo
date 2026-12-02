import { IsString } from '@scccccccc/elpis/validation';

/**
 * DELETE /api/project/product 的 body DTO
 *
 * 由 ProductController 的 @Body() 挂载。
 * 对照 1.0 elpis-demo/app/router-schema/business.js：required 里是
 * ['product_id', 'product_key']，product_key 虽没写进 properties 但 1.0 照样要求，
 * 这里按 1.0 原样保留（UI 删除只发 product_id 的已知缺陷不在本步修）。
 */
export class DeleteProductDto {
  @IsString()
  product_id: string;

  @IsString()
  product_key: string;
}
