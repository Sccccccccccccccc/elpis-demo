import {
  BaseController,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Query,
  Req,
} from '@scccccccc/elpis/nest';
import { CreateProductDto } from './dto/create-product.dto';
import { DeleteProductDto } from './dto/delete-product.dto';
import { GetProductDto } from './dto/get-product.dto';
import { GetProductListDto } from './dto/get-product-list.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductService } from './product.service';

/**
 * 商品接口
 *
 * 对照 1.0 app/controller/business.js + app/router/business.js：
 *   GET    /api/project/product/list
 *   GET    /api/project/product_enum/list
 *   GET    /api/project/product
 *   POST   /api/project/product
 *   PUT    /api/project/product
 *   DELETE /api/project/product
 * 路径一个字不改；project_key 由全局 ProjKeyInterceptor 挂到 req.projKey。
 */
@Controller('api/project')
export class ProductController extends BaseController {
  constructor(private readonly productService: ProductService) {
    super();
  }

  @Get('product/list')
  getList(@Query() dto: GetProductListDto, @Req() req: any) {
    const { list, metadata } = this.productService.getList(dto, req.projKey);

    return this.success(list, metadata);
  }

  @Get('product_enum/list')
  getProductEnumList() {
    return this.success(this.productService.getProductEnumList());
  }

  @Get('product')
  get(@Query() dto: GetProductDto, @Req() req: any) {
    return this.success(this.productService.get(dto.product_id, req.projKey));
  }

  @Post('product')
  @HttpCode(HttpStatus.OK)
  create(@Body() dto: CreateProductDto) {
    return this.success(this.productService.create(dto));
  }

  @Put('product')
  @HttpCode(HttpStatus.OK)
  update(@Body() dto: UpdateProductDto) {
    return this.success(this.productService.update(dto));
  }

  @Delete('product')
  @HttpCode(HttpStatus.OK)
  remove(@Body() dto: DeleteProductDto, @Req() req: any) {
    return this.success(
      this.productService.remove(dto.product_id, req.projKey),
    );
  }
}
