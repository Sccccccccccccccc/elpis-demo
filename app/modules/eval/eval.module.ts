import { Module } from '@scccccccc/elpis/nest';
import { EvalController } from './eval.controller';
import { EvalService } from './eval.service';

/**
 * Eval Module
 *
 * 与 Part2 业务 Module 同一套：编译进 dist/modules，由框架扫描装配；
 * ConfigService 由全局 ConfigModule 提供，这里不 import 框架内部 Module。
 */
@Module({
  controllers: [EvalController],
  providers: [EvalService],
})
export class EvalModule {}
