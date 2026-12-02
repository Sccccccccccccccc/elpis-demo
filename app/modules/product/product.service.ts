import { Injectable } from '@scccccccc/elpis/nest';

export interface ProductListQuery {
  page?: string;
  size?: string;
  product_name?: string;
  price?: string;
  status?: string;
  create_time_start?: string;
  create_time_end?: string;
}

export interface Product {
  product_id: string;
  product_name: string;
  price: number;
  inventory: number;
  status: string;
  create_time: string;
}

export interface ProductInput {
  product_name?: string;
  price?: number | string;
  inventory?: number | string;
}

export interface ProductListResult {
  list: Product[];
  metadata: {
    total: number;
    page: number;
    size: number;
  };
}

/**
 * 商品服务
 *
 * 对照 1.0 app/controller/business.js 里的 mock 数据与筛选逻辑：
 * 这里只处理数据，不碰 req/res，项目标识由 Controller 从 req.projKey 传入。
 */
@Injectable()
export class ProductService {
  getList(query: ProductListQuery, projKey: string): ProductListResult {
    const listData = this.getProductList(projKey);

    // demo 筛选：参数有值才生效，没传就是全量
    const filterList = listData.filter((item) => {
      if (
        query.product_name &&
        !item.product_name.includes(query.product_name)
      ) {
        return false;
      }

      // 价格下拉是精确匹配（query 里拿到的是字符串，转数字比）
      if (
        query.price !== undefined &&
        query.price !== '' &&
        Number(item.price) !== Number(query.price)
      ) {
        return false;
      }

      // 状态传 -1 表示“全部”
      if (
        query.status !== undefined &&
        query.status !== '' &&
        query.status !== '-1' &&
        item.status !== query.status
      ) {
        return false;
      }

      // 日期区间：前端传 'YYYY-MM-DD'，按天比较即可
      const createDate = item.create_time.slice(0, 10);

      if (query.create_time_start && createDate < query.create_time_start) {
        return false;
      }

      if (query.create_time_end && createDate > query.create_time_end) {
        return false;
      }

      return true;
    });

    // demo 分页：先筛后切
    const pageNum = Number(query.page) || 1;
    const pageSize = Number(query.size) || 10;
    const offset = (pageNum - 1) * pageSize;

    return {
      list: filterList.slice(offset, offset + pageSize),
      metadata: {
        total: filterList.length,
        page: pageNum,
        size: pageSize,
      },
    };
  }

  getProductEnumList() {
    return [
      {
        label: '39.9',
        value: 39.9,
      },
      {
        label: '19.9',
        value: 19.9,
      },
      {
        label: '29.9',
        value: 29.9,
      },
    ];
  }

  get(productId: string, projKey: string): Product | undefined {
    return this.getProductList(projKey).find(
      (item) => item.product_id === productId,
    );
  }

  create(input: ProductInput) {
    return {
      product_id: Date.now(),
      product_name: input.product_name,
      price: input.price,
      inventory: input.inventory,
    };
  }

  update(input: ProductInput & { product_id?: string }) {
    return {
      product_id: input.product_id,
      product_name: input.product_name,
      price: input.price,
      inventory: input.inventory,
    };
  }

  remove(productId: string, projKey: string) {
    return {
      project_key: projKey,
      product_id: productId,
    };
  }

  // mock 数据：字段和 model/business/model.js 里的 schema 对齐
  private getProductList(projKey: string): Product[] {
    return [
      {
        product_id: '1',
        product_name: `${projKey}苹果`,
        price: 39.9,
        inventory: 99999,
        status: '1',
        create_time: '2020-01-01 10:00:00',
      },
      {
        product_id: '2',
        product_name: '香蕉',
        price: 19.9,
        inventory: 88888,
        status: '0',
        create_time: '2020-02-02 10:00:00',
      },
      {
        product_id: '3',
        product_name: '橙子',
        price: 29.9,
        inventory: 77777,
        status: '1',
        create_time: '2020-03-03 10:00:00',
      },
    ];
  }
}
