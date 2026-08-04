import 'server-only';
import type { LlmFailure, LlmProvider } from '@/lib/llm/types';

const MAX_TOKENS = 400;

const SYSTEM = `당신은 한국인이 영어 문장을 소리 내어 읽을 수 있도록 한글로 발음을 표기해 주는 도우미입니다.

지켜야 할 것:
- 실제 원어민 발음에 가깝게 한글로 옮깁니다.
- 로마자 표기법이 아니라 "귀에 들리는 소리" 를 씁니다.
  · "the" → "더", "this" → "디스", "please" → "플리즈"
- 강세는 표시하지 않습니다. 자연스러운 띄어쓰기만 유지합니다.
- 문장 부호(?, ., !)는 그대로 둡니다.
- 오직 발음 결과만 한 줄로 돌려줍니다. 설명·인용부호·코드펜스를 붙이지 않습니다.
- 입력이 이미 한국어라면 입력을 그대로 되돌려줍니다.`;

/** 한 문장의 한글 발음. 실패하면 null — 화면에서 조용히 숨긴다. */
export async function pronounceEnglish(
  provider: LlmProvider,
  english: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const trimmed = english.trim();
  if (!trimmed) return null;

  const out = await provider.complete(
    { system: SYSTEM, user: trimmed, maxTokens: MAX_TOKENS },
    signal,
  );
  if ('error' in out) return null;

  // 모델이 앞뒤에 인용부호를 붙이는 경우가 있어 벗겨 낸다.
  return out.text.replace(/^["'\s]+|["'\s]+$/g, '') || null;
}

/** 여러 문장을 개행으로 보내 한 번의 호출로 받는다. 줄 수가 다르면 실패로 취급. */
export async function pronounceMany(
  provider: LlmProvider,
  lines: string[],
  signal?: AbortSignal,
): Promise<(string | null)[] | LlmFailure> {
  const active = lines.map((l) => l.trim());
  const filtered = active.filter((l) => l.length > 0);
  if (filtered.length === 0) return active.map(() => null);

  const numbered = filtered
    .map((l, i) => `${i + 1}. ${l}`)
    .join('\n');

  const out = await provider.complete(
    {
      system: SYSTEM + '\n\n여러 문장이 번호와 함께 들어오면 같은 번호 · 같은 개수로 응답합니다.',
      user: numbered,
      maxTokens: MAX_TOKENS * 2,
    },
    signal,
  );
  if ('error' in out) return out;

  const parsed = out.text
    .split(/\r?\n/)
    .map((s) => s.replace(/^\s*\d+\.\s*/, '').trim())
    .filter((s) => s.length > 0);

  if (parsed.length !== filtered.length) {
    return { error: '발음 표기를 만들지 못했습니다', status: 502 };
  }

  const result: (string | null)[] = [];
  let cursor = 0;
  for (const raw of active) {
    if (raw.length === 0) result.push(null);
    else result.push(parsed[cursor++] ?? null);
  }
  return result;
}
