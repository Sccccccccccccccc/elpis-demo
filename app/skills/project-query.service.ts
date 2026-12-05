import { createRequire } from 'module';

/** 框架 model/ 加载器返回的 project 对象，字段与框架 ProjectService 同源 */
export interface ProjectRecord {
  key?: string;
  modelKey?: string;
  name?: string;
  desc?: string;
  homePage?: string;
  [field: string]: unknown;
}

interface ModelItem {
  model?: Record<string, unknown>;
  project?: Record<string, ProjectRecord>;
}

type ModelLoader = (app: unknown) => ModelItem[];

const runtimeRequire = createRequire(__filename);

/**
 * demo 侧 ProjectService 等价实现
 *
 * 框架的 ProjectService 只经 Nest 容器提供，扫描出来的 Skill 文件拿不到容器，
 * 所以这里复用框架公开的 model 加载器（`./model/*` 出口）读取同一份真实数据，
 * 查询语义与 ProjectService.get(projKey) 一致。
 * 等 ai-registry 落地、ctx 能注入 services 后，只需替换本类的数据来源。
 */
export class ProjectQueryService {
  private modelList: ModelItem[] | undefined;

  get(projKey: string): ProjectRecord | undefined {
    for (const item of this.loadModelList()) {
      const project = item.project?.[projKey];

      if (project) {
        return project;
      }
    }

    return undefined;
  }

  private loadModelList(): ModelItem[] {
    if (!this.modelList) {
      const loadModel = runtimeRequire(
        '@scccccccc/elpis/model/index.js',
      ) as ModelLoader;

      this.modelList = loadModel({});
    }

    return this.modelList;
  }
}
