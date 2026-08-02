import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ProfileEditor } from './profile-editor';

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, nickname, avatar_url, color')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <div className="flex flex-col gap-4 px-6 py-6">
        <h1 className="text-title-lg font-semibold text-text">프로필을 찾을 수 없습니다</h1>
        <p className="text-body-sm text-text-muted">
          관리자에게 문의하거나 다시 가입해 주세요.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-hairline bg-card px-6 py-3">
        <Link
          href="/home"
          aria-label="뒤로가기"
          className="-ml-2 grid h-11 w-11 place-items-center rounded-full text-text"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
        </Link>
        <h1 className="text-title-lg font-semibold text-text">마이페이지</h1>
        <div className="w-11" />
      </header>

      <ProfileEditor
        userEmail={user.email ?? ''}
        profile={{
          id: profile.id,
          nickname: profile.nickname,
          avatar_url: profile.avatar_url,
          color: profile.color,
        }}
      />
    </div>
  );
}
