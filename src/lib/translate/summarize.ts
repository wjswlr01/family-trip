import 'server-only';
import type { LlmFailure, LlmProvider } from '@/lib/llm/types';
import type { PhotoSummary } from './types';

/** 사진 한 장 분량. 이보다 긴 OCR 결과는 위에서부터 끊는다. */
const MAX_INPUT = 6000;
const MAX_TOKENS = 2000;

const MAX_ITEMS = 12;
const MAX_CATEGORIES = 8;
const MAX_CAUTIONS = 12;
const MAX_RECOMMENDATIONS = 5;

const KINDS = ['menu', 'sign', 'notice', 'other'] as const;

const SYSTEM = `당신은 해외여행 중인 한국인 가족을 돕는 통역사입니다.
사진에서 뽑아낸 원문과 기계 번역을 받아, 한국어로 정리해 줍니다.

지켜야 할 것:
- 반드시 한국어로 답합니다.
- 원문에 없는 내용은 절대 만들어내지 않습니다. 확실하지 않으면 그 항목을 비웁니다.
- 기계 번역이 어색하면 원문을 근거로 자연스러운 한국어로 고쳐 씁니다.
- 메뉴판이면 어떤 종류의 식당인지, 어떤 분류가 있는지, 대표 메뉴가 무엇인지 설명합니다.
- cautions 에는 돈과 주의사항을 빠짐없이 담습니다: 카드 결제 수수료, 서비스 차지,
  주말·공휴일 할증, 알레르기 안내, 최소 주문 금액, 예약 규정, 인원 제한, 시간 제한 등.
  작게 적힌 글씨일수록 중요합니다. 금액·비율·조건은 원문 그대로 옮깁니다.
- recommendations 는 부모님이 함께인 6인 가족 기준으로 짧게 씁니다.

출력은 아래 형태의 JSON 하나만 보냅니다. 설명·인사·코드펜스를 붙이지 않습니다.
{
  "kind": "menu" | "sign" | "notice" | "other",
  "summary": "한 문단 요약",
  "categories": [{ "name": "분류 이름", "items": ["항목", "항목"] }],
  "cautions": ["주의사항"],
  "recommendations": ["추천"]
}
categories 는 메뉴판이 아니면 빈 배열로 둡니다.`;

/**
 * 사진을 보내지 않는다 — 원문 텍스트와 줄별 번역만으로 요약한다.
 * 이미지를 같이 보내면 비용과 지연이 몇 배가 되고, OCR 이 이미 글자를 다 뽑아 놨다.
 */
export async function summarizePhoto(
  provider: LlmProvider,
  input: { source: string; lines: { source: string; translated: string }[] },
  signal?: AbortSignal,
): Promise<PhotoSummary | LlmFailure> {
  const pairs = input.lines
    .map((l) => (l.translated && l.translated !== l.source ? `${l.source} → ${l.translated}` : l.source))
    .join('\n');

  const user = [
    '[사진에서 읽은 원문]',
    cap(input.source),
    '',
    '[줄별 기계 번역]',
    cap(pairs),
  ].join('\n');

  const out = await provider.complete({ system: SYSTEM, user, maxTokens: MAX_TOKENS }, signal);
  if ('error' in out) return out;

  const parsed = parseSummary(out.text);
  if (!parsed) {
    console.error('[llm] 요약 JSON 해석 실패:', out.text.slice(0, 500));
    return { error: '요약하지 못했습니다', status: 502 };
  }
  return parsed;
}

function cap(text: string): string {
  return text.length > MAX_INPUT ? text.slice(0, MAX_INPUT) : text;
}

/**
 * 모델이 JSON 만 보내라는 지시를 어기고 앞뒤에 말을 붙이는 경우가 있어
 * 첫 `{` 부터 마지막 `}` 까지만 떼어 읽는다.
 */
function parseSummary(text: string): PhotoSummary | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;

  const o = raw as Record<string, unknown>;
  const summary = typeof o.summary === 'string' ? o.summary.trim() : '';
  if (!summary) return null;

  return {
    kind: KINDS.find((k) => k === o.kind) ?? 'other',
    summary,
    categories: readCategories(o.categories),
    cautions: readStrings(o.cautions, MAX_CAUTIONS),
    recommendations: readStrings(o.recommendations, MAX_RECOMMENDATIONS),
  };
}

function readStrings(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim())
    .filter((v) => v.length > 0)
    .slice(0, limit);
}

function readCategories(value: unknown): PhotoSummary['categories'] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      name: typeof c.name === 'string' ? c.name.trim() : '',
      items: readStrings(c.items, MAX_ITEMS),
    }))
    .filter((c) => c.name.length > 0 && c.items.length > 0)
    .slice(0, MAX_CATEGORIES);
}
