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

    // 가입 성공 → 클라이언트에서 로그인 (signInWithPassword 는 anon key 로 OK)
    const supabase = createSupabaseBrowserClient();
    const { error: loginErr } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (loginErr) {
      // 가입은 성공했으니 로그인 페이지로 안내
      router.replace('/login');
      return;
    }
    router.replace('/home');
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-8">
      <header className="pt-4">
        <h1 className="text-2xl font-semibold text-zinc-900">가입하기</h1>
        <p className="mt-1 text-sm text-zinc-500">
          가족에게 받은 초대 코드가 필요해요
        </p>
      </header>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm text-zinc-600">닉네임</span>
          <input
            type="text"
            required
            maxLength={20}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-base outline-none focus:border-zinc-400"
            placeholder="예: 엄마, 아빠, 재원"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-zinc-600">이메일</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-base outline-none focus:border-zinc-400"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-zinc-600">비밀번호 (8자 이상)</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-base outline-none focus:border-zinc-400"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-zinc-600">초대 코드</span>
          <input
            type="text"
            required
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-base outline-none focus:border-zinc-400"
          />
        </label>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 rounded-xl bg-zinc-900 px-4 py-3 text-base font-medium text-white disabled:opacity-60"
        >
          {pending ? '가입 중…' : '가입하기'}
        </button>
      </form>

      <p className="mt-auto text-center text-sm text-zinc-500">
        이미 계정이 있으신가요?{' '}
        <Link href="/login" className="font-medium text-zinc-900 underline">
          로그인
        </Link>
      </p>
    </div>
  );
}
