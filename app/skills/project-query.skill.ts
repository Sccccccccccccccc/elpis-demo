import type {
  SkillContext,
  SkillDefinition,
} from '@scccccccc/elpis/app/ai/skill/skill.interface';
import { ProjectQueryService, type ProjectRecord } from './project-query.service';

/** 给模型看的项目摘要：menu / schemaConfig 这类大段前端配置不进上下文 */
interface ProjectSummary {
  key?: string;
  modelKey?: string;
  name?: string;
  desc?: string;
  homePage?: string;
}

/** 只从 input 里取 projKey；缺失或类型不对返回 undefined，由 execute 统一报明确错误 */
function readProjKey(input: unknown): string | undefined {
  if (!input || typeof input !== 'object') {
    return undefined;
  }

  const { projKey } = input as { projKey?: unknown };

  return typeof projKey === 'string' && projKey.trim()
    ? projKey.trim()
    : undefined;
}

function toProjectSummary(project: ProjectRecord): ProjectSummary {
  const { key, modelKey, name, desc, homePage } = project;

  return { key, modelKey, name, desc, homePage };
}

const projectQueryService = new ProjectQueryService();

const projectQuerySkill: SkillDefinition = {
  name: 'project-query',
  description:
    '按 projKey 查询项目配置，返回真实项目 JSON（key / modelKey / name / desc / homePage）',
  inputSchema: {
    type: 'object',
    properties: {
      projKey: { type: 'string' },
    },
    required: ['projKey'],
  },
  async execute(input: unknown, ctx: SkillContext): Promise<unknown> {
    // ctx 预留给 runtime / ai-registry 注入 services；本步数据源见 ProjectQueryService
    void ctx;

    const projKey = readProjKey(input);

    if (!projKey) {
      return { error: '缺少必填参数 projKey' };
    }

    const project = projectQueryService.get(projKey);

    if (!project) {
      return { error: `未找到项目 projKey：${projKey}` };
    }

    return toProjectSummary(project);
  },
};

export default projectQuerySkill;
