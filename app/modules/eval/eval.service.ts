import { ConfigService, Injectable } from '@scccccccc/elpis/nest';
import { readFile } from 'fs/promises';
import * as path from 'path';

export interface EvalCaseResult {
  id?: string;
  input?: string;
  pass?: boolean;
  reason?: string;
  runId?: string;
  [key: string]: unknown;
}

export interface EvalReport {
  suite: string;
  ranAt: string;
  results: EvalCaseResult[];
  passCount: number;
  failCount: number;
  [key: string]: unknown;
}

const DEFAULT_REPORT_PATH = './data/eval/report.json';

/**
 * Eval 报告读取
 *
 * 报告由终端 `npm run eval` 落盘，页面只读同一份 JSON；
 * 文件不存在时返回空报告，页面显示 0 / 0，不当作接口错误。
 */
@Injectable()
export class EvalService {
  constructor(private readonly configService: ConfigService) {}

  async readReport(): Promise<EvalReport> {
    const reportPath = this.resolveReportPath();

    try {
      const raw = await readFile(reportPath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;

      return isRecord(parsed) ? (parsed as EvalReport) : emptyReport();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return emptyReport();
      }

      throw error;
    }
  }

  private resolveReportPath(): string {
    const configured = this.configService.get('ai.eval.reportPath');
    const value =
      typeof configured === 'string' && configured.trim()
        ? configured.trim()
        : DEFAULT_REPORT_PATH;

    return path.resolve(process.cwd(), value);
  }
}

function emptyReport(): EvalReport {
  return {
    suite: '',
    ranAt: '',
    results: [],
    passCount: 0,
    failCount: 0,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
