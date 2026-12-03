import type {
  LlmChatOptions,
  LlmMessage,
  LlmProvider,
} from '@scccccccc/elpis/app/ai/llm/llm.interface';

const MOCK_REPLY = '[mock] 固定回复：离线 / Eval 可复现';

export class MockProvider implements LlmProvider {
  async chat(
    _messages: LlmMessage[],
    options: LlmChatOptions,
  ): Promise<string | AsyncIterable<string>> {
    if (options.stream) {
      return this.streamReply();
    }

    return MOCK_REPLY;
  }

  private async *streamReply(): AsyncIterable<string> {
    for (const char of Array.from(MOCK_REPLY)) {
      yield char;
    }
  }
}
