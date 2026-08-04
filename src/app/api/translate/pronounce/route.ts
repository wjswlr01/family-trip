import 'server-only';
import { NextResponse } from 'next/server';
import { requireAnthropicKey } from '@/lib/env';
import { anthropicProvider } from '@/lib/llm/anthropic';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { keyOrNull } from '@/lib/translate/google';
import { pronounceMany } from '@/lib/translate/pronounce';

export const runtime = 'nodejs';

/**
 * 영어 문장을 한글 발음으로 표기.
 *   POST /api/translate/pronounce  { texts: string[] }
 *   → { pronunciations: (string | null)[] }
 *
 * 요약과 같은 LLM(Claude Haiku)을 재사용한다. 발음이 안 뽑히면 null 로 표시하고
 * 화면에서 조용히 숨긴다 — 발음이 필수가 아니라 편의 기능이라서.
 */

const MAX_ITEMS = 30;
const MAX_LEN = 400;

export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    console.error('[translate] pronounce unhandled', err);
    return NextResponse.json({ error: '발음 표기를 만들지 못했습니다' }, { status: 500 });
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

  const texts = readTexts(body);
  if (!texts) {
    return NextResponse.json({ error: '발음을 만들 문장이 없어요' }, { status: 400 });
  }

  const key = keyOrNull(requireAnthropicKey);
  if (!key) {
    console.error('[translate] 키 없음 — .env.local 확인: ANTHROPIC_API_KEY');
    return NextResponse.json(
      { error: '발음 기능이 아직 준비되지 않았어요' },
      { status: 503 },
    );
  }

  const out = await pronounceMany(anthropicProvider(key), texts, req.signal);
  if ('error' in out) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }
  return NextResponse.json({ pronunciations: out });
}

function readTexts(body: unknown): string[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const o = body as Record<string, unknown>;
  if (!Array.isArray(o.texts)) return null;
  const list = o.texts
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.slice(0, MAX_LEN))
    .slice(0, MAX_ITEMS);
  if (list.length === 0) return null;
  return list;
}
