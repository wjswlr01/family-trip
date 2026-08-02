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
      <div className="h-8 w-32 animate-pulse rounded bg-mute" />
      <div className="h-40 animate-pulse rounded-card bg-mute" />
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
        <h1 className="text-title-lg font-semibold text-text">가족여행</h1>
        <p className="mt-1 text-body-sm text-text-muted">로그인해서 여행을 이어가요</p>
      </header>

      {reason === 'no_profile' && (
        <p className="rounded-button bg-warning-subtle px-3 py-2 text-body-sm text-warning-strong">
          이 계정은 초대 코드로 가입되지 않아 사용할 수 없습니다. 가족의 초대 코드로 다시 가입해 주세요.
        </p>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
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
          <span className="text-label font-semibold text-text-muted">비밀번호</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
          {pending ? '로그인 중…' : '로그인'}
        </button>
      </form>

      <p className="mt-auto text-center text-body-sm text-text-muted">
        아직 계정이 없으신가요?{' '}
        <Link
          href="/signup"
          className="font-semibold text-text underline underline-offset-[3px]"
        >
          가입하기
        </Link>
      </p>
    </div>
  );
}
