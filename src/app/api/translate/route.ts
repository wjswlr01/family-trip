import 'server-only';
import { NextResponse } from 'next/server';
import { requireGoogleTranslateKey } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { keyOrNull, translateText, MAX_TEXT_LENGTH } from '@/lib/translate/google';
import { LANG, type Direction } from '@/lib/translate/types';

export const runtime = 'nodejs';

/**
 * 텍스트 번역.
 *   POST /api/translate  { text: string, direction: 'ko-en' | 'en-ko' }
 *
 * GOOGLE_TRANSLATE_API_KEY 는 오직 서버 라우트에서만 쓴다 (SPEC §8).
 *
 * 어떤 경로로 끝나도 JSON 본문을 돌려준다. 본문 없는 500 이 나가면 클라이언트의
 * 파싱이 먼저 죽어서 사용자는 원인을 알 수 없는 에러만 보게 된다.
 */
export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    console.error('[translate] unhandled', err);
    return NextResponse.json({ error: '번역하지 못했습니다' }, { status: 500 });
  }
}

async function handle(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const text = typeof b.text === 'string' ? b.text.trim() : '';
  const direction = b.direction;
  if (!text) {
    return NextResponse.json({ error: '번역할 내용을 입력해 주세요' }, { status: 400 });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json({ error: '글이 너무 길어요' }, { status: 400 });
  }
  if (direction !== 'ko-en' && direction !== 'en-ko') {
    return NextResponse.json({ error: 'invalid direction' }, { status: 400 });
  }

  const apiKey = keyOrNull(requireGoogleTranslateKey);
  if (!apiKey) {
    console.error('[translate] GOOGLE_TRANSLATE_API_KEY 없음 — .env.local 확인');
    return NextResponse.json({ error: '번역 기능이 아직 준비되지 않았어요' }, { status: 503 });
  }

  const { from, to } = LANG[direction as Direction];
  const out = await translateText(text, from, to, apiKey);
  if ('error' in out) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }

  return NextResponse.json({ source: text, translated: out.text });
}
