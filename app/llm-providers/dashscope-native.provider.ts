import type {
  LlmChatOptions,
  LlmMessage,
  LlmProvider,
} from '@scccccccc/elpis/app/ai/llm/llm.interface';

/**
 * 原生协议对照标本：本步只保留 LlmProvider 形状，不调用、不发请求。
 */
export class DashscopeNativeProvider implements LlmProvider {
  async chat(
    _messages: LlmMessage[],
    _options: LlmChatOptions,
  ): Promise<string | AsyncIterable<string>> {
    throw new Error(
      '[dashscope-native] native protocol specimen is not wired in this step',
    );
  }
}
