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
import { ArticleService } from './article.service';
import { CreateArticleDto } from './dto/create-article.dto';
import { DeleteArticleDto } from './dto/delete-article.dto';
import { GetArticleDto } from './dto/get-article.dto';
import { GetArticleListDto } from './dto/get-article-list.dto';
import { UpdateArticleDto } from './dto/update-article.dto';

/**
 * 文章接口
 *
 *   GET    /api/project/article/list
 *   GET    /api/project/article
 *   POST   /api/project/article
 *   PUT    /api/project/article
 *   DELETE /api/project/article
 *
 * project_key 由全局 ProjKeyInterceptor 挂到 req.projKey（缺了返回 446），
 * 登录态由全局 AuthTokenGuard 处理（匿名 401），Controller 不重复判断。
 * 成功统一 this.success(data, metadata)，列表 metadata = { total, page, size }。
 */
@Controller('api/project')
export class ArticleController extends BaseController {
  constructor(private readonly articleService: ArticleService) {
    super();
  }

  @Get('article/list')
  async getList(@Query() dto: GetArticleListDto) {
    const { list, metadata } = await this.articleService.getList(dto);

    return this.success(list, metadata);
  }

  @Get('article')
  async get(@Query() dto: GetArticleDto) {
    return this.success(await this.articleService.get(dto.id));
  }

  @Post('article')
  @HttpCode(HttpStatus.OK)
  async create(@Body() dto: CreateArticleDto, @Req() req: any) {
    // author_id 取当前登录用户（AuthTokenGuard 已挂 req.user）
    return this.success(await this.articleService.create(dto, req.user?.id));
  }

  @Put('article')
  @HttpCode(HttpStatus.OK)
  async update(@Body() dto: UpdateArticleDto) {
    return this.success(await this.articleService.update(dto));
  }

  @Delete('article')
  @HttpCode(HttpStatus.OK)
  async remove(@Body() dto: DeleteArticleDto) {
    return this.success(await this.articleService.remove(dto.id));
  }
}
