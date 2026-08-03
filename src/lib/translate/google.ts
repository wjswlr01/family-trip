import 'server-only';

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

export async function translateText(
  text: string,
  from: string,
  to: string,
  apiKey: string,
): Promise<{ text: string } | Failure> {
  let res: Response;
  try {
    res = await fetch(`${TRANSLATE_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q: text, source: from, target: to, format: 'text' }),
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
  const out = json.data?.translations?.[0]?.translatedText;
  if (!out) return { error: '번역하지 못했습니다', status: 502 };
  return { text: decodeEntities(out) };
}

/** 사진에서 글자를 뽑는다. 찾지 못하면 빈 문자열. */
export async function detectText(
  base64Image: string,
  apiKey: string,
): Promise<{ text: string } | Failure> {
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
      error?: { message?: string };
    }[];
  };
  const first = json.responses?.[0];
  if (first?.error) {
    console.error('[translate] vision response error', first.error.message);
    return { error: '사진을 읽지 못했습니다', status: 502 };
  }
  return { text: (first?.fullTextAnnotation?.text ?? '').trim() };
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
