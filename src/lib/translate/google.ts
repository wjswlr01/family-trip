import 'server-only';
import type { Box } from './types';

/** 부모님이 손으로 넣는 문장이라 이 정도면 충분하다. 오타로 붙여넣은 장문을 막는 용도. */
export const MAX_TEXT_LENGTH = 2000;

const TRANSLATE_URL = 'https://translation.googleapis.com/language/translate/v2';
const VISION_URL = 'https://vision.googleapis.com/v1/images:annotate';

type Failure = { error: string; status: number };

/**
 * env 의 require*Key 는 값이 없으면 throw 한다. 라우트에서 그대로 터지면 본문 없는
 * 500 이 나가고, 클라이언트의 res.json() 이 "Unexpected end of JSON input" 으로 죽어
 * 사용자는 아무 설명도 못 받는다. 키 유무는 예외가 아니라 값으로 다룬다.
 */
export function keyOrNull(read: () => string): string | null {
  try {
    return read();
  } catch {
    return null;
  }
}

/** v2 가 한 요청에 받아 주는 q 개수. 이보다 많은 줄은 나눠 보낸다. */
const MAX_SEGMENTS = 128;

/**
 * 여러 문장을 한 번에 번역한다. 메뉴판 한 장이 수십 줄이 되므로 줄마다 호출하면
 * 지연도 비용도 줄 수에 비례해 커진다. 순서는 요청한 순서 그대로 돌아온다.
 */
export async function translateBatch(
  texts: string[],
  from: string,
  to: string,
  apiKey: string,
): Promise<{ texts: string[] } | Failure> {
  const out: string[] = [];

  for (let i = 0; i < texts.length; i += MAX_SEGMENTS) {
    const chunk = texts.slice(i, i + MAX_SEGMENTS);
    let res: Response;
    try {
      res = await fetch(`${TRANSLATE_URL}?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ q: chunk, source: from, target: to, format: 'text' }),
      });
    } catch {
      return { error: '번역 서버에 연결하지 못했습니다', status: 502 };
    }

    if (!res.ok) {
      // 키·쿼터 정보가 섞일 수 있어 상세는 서버 로그에만 남긴다.
      console.error('[translate] v2 failed', res.status, await res.text());
      return { error: '번역하지 못했습니다', status: 502 };
    }

    const json = (await res.json()) as {
      data?: { translations?: { translatedText?: string }[] };
    };
    const got = json.data?.translations;
    if (!got || got.length !== chunk.length) {
      return { error: '번역하지 못했습니다', status: 502 };
    }
    for (const t of got) out.push(decodeEntities(t.translatedText ?? ''));
  }

  return { texts: out };
}

export async function translateText(
  text: string,
  from: string,
  to: string,
  apiKey: string,
): Promise<{ text: string } | Failure> {
  const out = await translateBatch([text], from, to, apiKey);
  if ('error' in out) return out;
  if (!out.texts[0]) return { error: '번역하지 못했습니다', status: 502 };
  return { text: out.texts[0] };
}

/** 한 낱말과 그 낱말이 사진에서 차지한 자리 (이미지 픽셀). */
export type Word = { text: string; box: Box };

/** 사진에서 글자를 뽑는다. 찾지 못하면 빈 문자열 + 빈 목록. */
export async function detectText(
  base64Image: string,
  apiKey: string,
): Promise<{ text: string; words: Word[] } | Failure> {
  let res: Response;
  try {
    res = await fetch(`${VISION_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            image: { content: base64Image },
            features: [{ type: 'TEXT_DETECTION' }],
            // 메뉴판·표지판은 대부분 영어다. 힌트를 주면 오인식이 줄어든다.
            imageContext: { languageHints: ['en', 'ko'] },
          },
        ],
      }),
    });
  } catch {
    return { error: '이미지 서버에 연결하지 못했습니다', status: 502 };
  }

  if (!res.ok) {
    console.error('[translate] vision failed', res.status, await res.text());
    return { error: '사진을 읽지 못했습니다', status: 502 };
  }

  const json = (await res.json()) as {
    responses?: {
      fullTextAnnotation?: { text?: string };
      textAnnotations?: {
        description?: string;
        boundingPoly?: { vertices?: { x?: number; y?: number }[] };
      }[];
      error?: { message?: string };
    }[];
  };
  const first = json.responses?.[0];
  if (first?.error) {
    console.error('[translate] vision response error', first.error.message);
    return { error: '사진을 읽지 못했습니다', status: 502 };
  }

  // textAnnotations[0] 은 전체 텍스트를 한 덩어리로 되풀이한 것이라 낱말이 아니다.
  const words: Word[] = [];
  for (const a of (first?.textAnnotations ?? []).slice(1)) {
    const text = (a.description ?? '').trim();
    const box = toBox(a.boundingPoly?.vertices ?? []);
    if (text && box) words.push({ text, box });
  }

  return { text: (first?.fullTextAnnotation?.text ?? '').trim(), words };
}

/** 네 점으로 오는 다각형을 축에 맞춘 사각형으로 눌러 준다. 기운 글씨도 자리는 잡힌다. */
function toBox(vertices: { x?: number; y?: number }[]): Box | null {
  if (vertices.length === 0) return null;
  // 좌표가 0 일 때 Vision 은 x·y 를 아예 빼고 보낸다.
  const xs = vertices.map((v) => v.x ?? 0);
  const ys = vertices.map((v) => v.y ?? 0);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const w = Math.max(...xs) - x;
  const h = Math.max(...ys) - y;
  if (w <= 0 || h <= 0) return null;
  return { x, y, w, h };
}

/** format:'text' 로 보내도 따옴표류가 &#39; 로 돌아오는 경우가 있다. */
function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
