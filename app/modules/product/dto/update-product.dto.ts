import {
  IsNumberOrString,
  IsOptional,
  IsString,
} from '@scccccccc/elpis/validation';

/**
 * PUT /api/project/product 的 body DTO
 *
 * 由 ProductController 的 @Body() 挂载。
 * 对照 1.0 elpis-demo/app/router-schema/business.js：product_id / product_name 必填，
 * price / inventory 为 1.0 的 ['number', 'string'] 联合类型。
 */
export class UpdateProductDto {
  @IsString()
  product_id: string;

  @IsString()
  product_name: string;

  @IsOptional()
  @IsNumberOrString()
  price?: number | string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsNumberOrString()
  inventory?: number | string;
}
