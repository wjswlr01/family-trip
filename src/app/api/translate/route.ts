import 'server-only';
import { NextResponse } from 'next/server';
import { requireGoogleTranslateKey } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { translateText, MAX_TEXT_LENGTH } from '@/lib/translate/google';
import { LANG, type Direction } from '@/lib/translate/types';

export const runtime = 'nodejs';

/**
 * 텍스트 번역.
 *   POST /api/translate  { text: string, direction: 'ko-en' | 'en-ko' }
 *
 * GOOGLE_TRANSLATE_API_KEY 는 오직 서버 라우트에서만 쓴다 (SPEC §8).
 */
export async function POST(req: Request) {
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

  const { from, to } = LANG[direction as Direction];
  const out = await translateText(text, from, to, requireGoogleTranslateKey());
  if ('error' in out) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }

  return NextResponse.json({ source: text, translated: out.text });
}
