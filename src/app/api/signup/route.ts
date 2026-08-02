import 'server-only';
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rate-limit';
import { pickNextColor } from '@/lib/palette';

export const runtime = 'nodejs';

function timingSafeStringEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) {
    // 길이가 다르면 timingSafeEqual 은 에러. dummy compare 로 시간 유출 최소화 후 false.
    const filler = Buffer.alloc(ab.length);
    crypto.timingSafeEqual(ab, filler);
    return false;
  }
  return crypto.timingSafeEqual(ab, bb);
}

function clientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]!.trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = checkRateLimit(`signup:${ip}`, { max: 5, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
  }

  const { email, password, invite_code, nickname } = body as Record<string, unknown>;
  const emailStr = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const passwordStr = typeof password === 'string' ? password : '';
  const inviteStr = typeof invite_code === 'string' ? invite_code : '';
  const nicknameStr = typeof nickname === 'string' ? nickname.trim() : '';

  if (!emailStr || !passwordStr || !inviteStr || !nicknameStr) {
    return NextResponse.json({ error: '모든 필드를 입력하세요.' }, { status: 400 });
  }
  if (!EMAIL_RE.test(emailStr)) {
    return NextResponse.json({ error: '이메일 형식이 올바르지 않습니다.' }, { status: 400 });
  }
  if (passwordStr.length < 8) {
    return NextResponse.json({ error: '비밀번호는 8자 이상이어야 합니다.' }, { status: 400 });
  }
  if (nicknameStr.length > 20) {
    return NextResponse.json({ error: '닉네임은 20자 이하로 입력하세요.' }, { status: 400 });
  }

  const inviteEnv = process.env.INVITE_CODE;
  if (!inviteEnv) {
    console.error('[signup] INVITE_CODE not configured');
    return NextResponse.json({ error: '서버 설정 오류입니다.' }, { status: 500 });
  }
  if (!timingSafeStringEqual(inviteStr, inviteEnv)) {
    return NextResponse.json({ error: '초대 코드가 올바르지 않습니다.' }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();

  const { data: existing, error: colorErr } = await admin
    .from('profiles')
    .select('color');
  if (colorErr) {
    console.error('[signup] profiles color read failed', colorErr);
    return NextResponse.json({ error: '가입 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
  const color = pickNextColor((existing ?? []).map((r) => r.color as string));

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: emailStr,
    password: passwordStr,
    email_confirm: true,
    user_metadata: { nickname: nicknameStr },
  });
  if (createErr || !created?.user) {
    const message = createErr?.message ?? '가입에 실패했습니다.';
    const lower = message.toLowerCase();
    const isDup = lower.includes('already') || lower.includes('registered');
    return NextResponse.json(
      { error: isDup ? '이미 가입된 이메일입니다.' : message },
      { status: isDup ? 409 : 400 },
    );
  }

  const { error: profileErr } = await admin.from('profiles').insert({
    id: created.user.id,
    nickname: nicknameStr,
    color,
  });
  if (profileErr) {
    await admin.auth.admin.deleteUser(created.user.id).catch(() => {});
    console.error('[signup] profiles insert failed', profileErr);
    return NextResponse.json(
      { error: '프로필 생성에 실패했습니다.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
