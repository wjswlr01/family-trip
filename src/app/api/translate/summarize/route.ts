import 'server-only';
import { NextResponse } from 'next/server';
import { requireAnthropicKey } from '@/lib/env';
import { anthropicProvider } from '@/lib/llm/anthropic';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { keyOrNull } from '@/lib/translate/google';
import { summarizePhoto } from '@/lib/translate/summarize';

export const runtime = 'nodejs';

/**
 * 사진 번역 결과 요약 —
 *   POST /api/translate/summarize  { source, lines: [{ source, translated }] }
 *
 * 사진은 받지 않는다. 이미 뽑아 놓은 글자만 넘긴다 (SPEC §8.4).
 */

/** 사진 한 장에서 나올 줄 수. 넘치는 줄은 잘라 보낸다. */
const MAX_LINES = 300;

export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    console.error('[translate] summarize unhandled', err);
    return NextResponse.json({ error: '요약하지 못했습니다' }, { status: 500 });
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

  const input = readInput(body);
  if (!input) {
    return NextResponse.json({ error: '요약할 내용이 없어요' }, { status: 400 });
  }

  const key = keyOrNull(requireAnthropicKey);
  if (!key) {
    console.error('[translate] 키 없음 — .env.local 확인: ANTHROPIC_API_KEY');
    return NextResponse.json({ error: '요약 기능이 아직 준비되지 않았어요' }, { status: 503 });
  }

  const out = await summarizePhoto(anthropicProvider(key), input, req.signal);
  if ('error' in out) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }
  return NextResponse.json(out);
}

function readInput(
  body: unknown,
): { source: string; lines: { source: string; translated: string }[] } | null {
  if (typeof body !== 'object' || body === null) return null;
  const o = body as Record<string, unknown>;

  const lines = Array.isArray(o.lines)
    ? o.lines
        .filter((l): l is Record<string, unknown> => typeof l === 'object' && l !== null)
        .map((l) => ({
          source: typeof l.source === 'string' ? l.source : '',
          translated: typeof l.translated === 'string' ? l.translated : '',
        }))
        .filter((l) => l.source.length > 0)
        .slice(0, MAX_LINES)
    : [];

  const source = typeof o.source === 'string' ? o.source.trim() : '';
  if (!source && lines.length === 0) return null;
  return { source: source || lines.map((l) => l.source).join('\n'), lines };
}
