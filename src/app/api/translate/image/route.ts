import 'server-only';
import { NextResponse } from 'next/server';
import { requireGoogleTranslateKey, requireGoogleVisionKey } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { detectText, keyOrNull, translateBatch, MAX_TEXT_LENGTH } from '@/lib/translate/google';
import { groupIntoLines, type Line } from '@/lib/translate/lines';
import { LANG, type Direction } from '@/lib/translate/types';

export const runtime = 'nodejs';

/**
 * 사진 번역 — Vision TEXT_DETECTION → Translation.
 *   POST /api/translate/image  (multipart: image=File, direction='ko-en'|'en-ko')
 *
 * 이미지는 저장하지 않는다. 메모리에서 base64 로 바꿔 Vision 에 넘기고 버린다.
 */

/**
 * 서버리스 배포의 요청 본문 상한(약 4.5MB)보다 낮게 잡는다. 상한을 넘기면 우리 코드가
 * 아니라 플랫폼이 JSON 아닌 응답을 돌려주기 때문에, 여기서 먼저 잘라 안내한다.
 * 클라이언트가 긴 변 1600px 로 줄여 보내므로 실제로는 훨씬 아래에서 걸린다.
 */
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    console.error('[translate] image unhandled', err);
    return NextResponse.json({ error: '사진을 번역하지 못했습니다' }, { status: 500 });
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

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'invalid form data' }, { status: 400 });
  }

  const file = form.get('image');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: '사진을 첨부해 주세요' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: '사진이 너무 커요' }, { status: 413 });
  }
  if (file.type && !file.type.startsWith('image/')) {
    return NextResponse.json({ error: '사진 파일만 보낼 수 있어요' }, { status: 400 });
  }

  const direction = form.get('direction');
  if (direction !== 'ko-en' && direction !== 'en-ko') {
    return NextResponse.json({ error: 'invalid direction' }, { status: 400 });
  }

  // 좌표를 퍼센트로 바꾸는 기준. 클라이언트가 줄여서 보낸 그 사진의 픽셀 크기다.
  const width = Number(form.get('width'));
  const height = Number(form.get('height'));
  if (!(width > 0) || !(height > 0)) {
    return NextResponse.json({ error: 'invalid image size' }, { status: 400 });
  }

  const visionKey = keyOrNull(requireGoogleVisionKey);
  const translateKey = keyOrNull(requireGoogleTranslateKey);
  if (!visionKey || !translateKey) {
    console.error(
      '[translate] 키 없음 — .env.local 확인:',
      [!visionKey && 'GOOGLE_VISION_API_KEY', !translateKey && 'GOOGLE_TRANSLATE_API_KEY']
        .filter(Boolean)
        .join(', '),
    );
    return NextResponse.json(
      { error: '사진 번역 기능이 아직 준비되지 않았어요' },
      { status: 503 },
    );
  }

  const base64 = Buffer.from(await file.arrayBuffer()).toString('base64');
  const detected = await detectText(base64, visionKey);
  if ('error' in detected) {
    return NextResponse.json({ error: detected.error }, { status: detected.status });
  }
  if (!detected.text) {
    return NextResponse.json({ error: '글자를 찾지 못했어요' }, { status: 422 });
  }

  const { from, to } = LANG[direction as Direction];

  // 줄 단위로 합쳐서 한 번에 번역한다. 낱말마다 부르면 뜻도 깨지고 호출 수도 늘어난다.
  const lines = capTotalLength(groupIntoLines(detected.words));
  if (lines.length === 0) {
    return NextResponse.json({ error: '글자를 찾지 못했어요' }, { status: 422 });
  }

  const out = await translateBatch(
    lines.map((l) => l.text),
    from,
    to,
    translateKey,
  );
  if ('error' in out) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }

  return NextResponse.json({
    source: lines.map((l) => l.text).join('\n'),
    translated: out.texts.join('\n'),
    lines: lines.map((l, i) => ({
      source: l.text,
      // 번역이 비어 돌아온 줄도 목록에서 빠지면 안 된다 — 원문을 그대로 채운다.
      translated: out.texts[i] || l.text,
      box: {
        x: (l.box.x / width) * 100,
        y: (l.box.y / height) * 100,
        w: (l.box.w / width) * 100,
        h: (l.box.h / height) * 100,
      },
    })),
  });
}

/** 글자가 빼곡한 사진 한 장으로 번역 분량이 무한히 늘어나지 않게 위에서부터 끊는다. */
function capTotalLength(lines: Line[]): Line[] {
  const out: Line[] = [];
  let total = 0;
  for (const line of lines) {
    if (total + line.text.length > MAX_TEXT_LENGTH) break;
    total += line.text.length;
    out.push(line);
  }
  return out;
}
