'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);

    // NOTE: 클라이언트에서 supabase.auth.signUp() 을 절대 호출하지 않는다.
    // 가입은 오직 서버 라우트(/api/signup)에서만 진행.
    const res = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
        invite_code: inviteCode,
        nickname: nickname.trim(),
      }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: '가입에 실패했습니다.' }));
      setError(body.error ?? '가입에 실패했습니다.');
      setPending(false);
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const { error: loginErr } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (loginErr) {
      router.replace('/login');
      return;
    }
    router.replace('/home');
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-8">
      <header className="pt-4">
        <h1 className="text-title-lg font-semibold text-text">가입하기</h1>
        <p className="mt-1 text-body-sm text-text-muted">가족에게 받은 초대 코드가 필요해요</p>
      </header>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-label font-semibold text-text-muted">닉네임</span>
          <input
            type="text"
            required
            maxLength={20}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="h-13 rounded-button border border-hairline bg-card px-4 py-3 text-body-lg outline-none focus:border-accent"
            placeholder="예: 엄마, 아빠, 재원"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-label font-semibold text-text-muted">이메일</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-13 rounded-button border border-hairline bg-card px-4 py-3 text-body-lg outline-none focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-label font-semibold text-text-muted">비밀번호 (8자 이상)</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-13 rounded-button border border-hairline bg-card px-4 py-3 text-body-lg outline-none focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-label font-semibold text-text-muted">초대 코드</span>
          <input
            type="text"
            required
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            className="h-13 rounded-button border border-hairline bg-card px-4 py-3 text-body-lg outline-none focus:border-accent"
          />
        </label>

        {error && (
          <p className="rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 h-13 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled disabled:text-white"
        >
          {pending ? '가입 중…' : '가입하기'}
        </button>
      </form>

      <p className="mt-auto text-center text-body-sm text-text-muted">
        이미 계정이 있으신가요?{' '}
        <Link
          href="/login"
          className="font-semibold text-text underline underline-offset-[3px]"
        >
          로그인
        </Link>
      </p>
    </div>
  );
}
