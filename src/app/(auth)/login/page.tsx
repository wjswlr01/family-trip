'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-8 pt-4">
      <div className="h-8 w-32 animate-pulse rounded bg-zinc-100" />
      <div className="h-40 animate-pulse rounded-2xl bg-zinc-100" />
    </div>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get('next') ?? '/home';
  const reason = params.get('reason');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      setError('이메일 또는 비밀번호가 올바르지 않습니다.');
      setPending(false);
      return;
    }
    router.replace(nextPath);
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-8">
      <header className="pt-4">
        <h1 className="text-2xl font-semibold text-zinc-900">가족여행</h1>
        <p className="mt-1 text-sm text-zinc-500">로그인해서 여행을 이어가요</p>
      </header>

      {reason === 'no_profile' && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          이 계정은 초대 코드로 가입되지 않아 사용할 수 없습니다. 가족의 초대 코드로 다시 가입해 주세요.
        </p>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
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
          <span className="text-sm text-zinc-600">비밀번호</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
          {pending ? '로그인 중…' : '로그인'}
        </button>
      </form>

      <p className="mt-auto text-center text-sm text-zinc-500">
        아직 계정이 없으신가요?{' '}
        <Link href="/signup" className="font-medium text-zinc-900 underline">
          가입하기
        </Link>
      </p>
    </div>
  );
}
