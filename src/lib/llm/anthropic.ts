import 'server-only';
import type { LlmProvider, LlmRequest } from './types';

/**
 * Anthropic Messages API. SDK 없이 fetch 로 부른다 (Google API 들과 같은 방식).
 *
 * 모델은 Haiku 4.5 — 공식 문서에 적힌 문자열 그대로 둔다. 별칭(claude-haiku-4-5)은
 * 새 스냅샷이 나오면 가리키는 대상이 바뀌므로, 응답 형태가 흔들리지 않게
 * 날짜가 붙은 스냅샷 ID 를 쓴다.
 */
const MODEL = 'claude-haiku-4-5-20251001';
const URL = 'https://api.anthropic.com/v1/messages';
const VERSION = '2023-06-01';

export function anthropicProvider(apiKey: string): LlmProvider {
  return {
    async complete(req: LlmRequest, signal?: AbortSignal) {
      let res: Response;
      try {
        res = await fetch(URL, {
          method: 'POST',
          signal,
          headers: {
            'content-type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': VERSION,
          },
          body: JSON.stringify({
            model: MODEL,
            max_tokens: req.maxTokens,
            system: req.system,
            messages: [{ role: 'user', content: req.user }],
          }),
        });
      } catch {
        return { error: '요약 서버에 연결하지 못했습니다', status: 502 };
      }

      if (!res.ok) {
        // 키·조직 정보가 섞일 수 있어 상세는 서버 로그에만 남긴다.
        console.error('[llm] anthropic failed', res.status, await res.text());
        if (res.status === 429) {
          return { error: '잠시 후 다시 시도해 주세요', status: 429 };
        }
        return { error: '요약하지 못했습니다', status: 502 };
      }

      const json = (await res.json()) as {
        content?: { type?: string; text?: string }[];
        stop_reason?: string;
      };
      const text = (json.content ?? [])
        .filter((b) => b.type === 'text')
        .map((b) => b.text ?? '')
        .join('')
        .trim();

      if (!text) {
        return { error: '요약하지 못했습니다', status: 502 };
      }
      // 길이 상한에 걸려 잘린 응답은 JSON 이 닫히지 않는다 — 파싱 전에 걸러낸다.
      if (json.stop_reason === 'max_tokens') {
        return { error: '요약이 너무 길어 정리하지 못했습니다', status: 502 };
      }
      return { text };
    },
  };
}
