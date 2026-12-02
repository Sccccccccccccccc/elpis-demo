import { Module } from '@scccccccc/elpis/nest';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';

/**
 * Product Module
 *
 * 接管 1.0 app/controller/business.js + app/router/business.js 的商品接口；
 * 路径、返回格式、442 参数校验与 1.0 保持一致。
 */
@Module({
  controllers: [ProductController],
  providers: [ProductService],
})
export class ProductModule {}
