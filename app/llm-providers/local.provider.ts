import type {
  LlmChatOptions,
  LlmMessage,
  LlmProvider,
} from '@scccccccc/elpis/app/ai/llm/llm.interface';

const LOCAL_REPLY = '[local] 内网自部署模型返回';

export class LocalProvider implements LlmProvider {
  async chat(
    _messages: LlmMessage[],
    options: LlmChatOptions,
  ): Promise<string | AsyncIterable<string>> {
    if (options.stream) {
      return this.streamReply();
    }

    return LOCAL_REPLY;
  }

  private async *streamReply(): AsyncIterable<string> {
    for (const char of Array.from(LOCAL_REPLY)) {
      yield char;
    }
  }
}
