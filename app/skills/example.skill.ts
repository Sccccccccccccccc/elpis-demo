import type {
  SkillContext,
  SkillDefinition,
} from '@scccccccc/elpis/app/ai/skill/skill.interface';

const exampleSkill: SkillDefinition = {
  name: 'example',
  description: 'Empty shell skill used to verify the build.',
  inputSchema: {
    type: 'object',
    properties: {},
  },
  async execute(input: unknown, ctx: SkillContext): Promise<unknown> {
    void input;
    void ctx;
    return undefined;
  },
};

export default exampleSkill;
