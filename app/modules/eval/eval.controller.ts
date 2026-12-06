import {
  BaseController,
  Controller,
  Get,
  Header,
} from '@scccccccc/elpis/nest';
import { EvalService } from './eval.service';

/**
 * Eval 报告接口（demo 自有命名空间，不占框架的 /api/ai）
 *
 * GET /api/eval/report
 * 仍走全局登录 + 验签，不加白名单。
 */
@Controller('api/eval')
export class EvalController extends BaseController {
  constructor(private readonly evalService: EvalService) {
    super();
  }

  @Get('report')
  @Header('Cache-Control', 'no-store')
  async report() {
    return this.success(await this.evalService.readReport());
  }
}
