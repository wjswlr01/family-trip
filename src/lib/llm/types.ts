/**
 * LLM provider 를 갈아 끼울 수 있게 두는 최소 인터페이스.
 * 요약 로직은 이 타입에만 의존하므로, 나중에 다른 provider 를 넣어도
 * 프롬프트·파싱 코드는 그대로 쓴다.
 */

export type LlmFailure = { error: string; status: number };

export type LlmRequest = {
  system: string;
  user: string;
  maxTokens: number;
};

export interface LlmProvider {
  /** 응답 본문 텍스트를 그대로 돌려준다. JSON 해석은 부르는 쪽이 한다. */
  complete(req: LlmRequest, signal?: AbortSignal): Promise<{ text: string } | LlmFailure>;
}
