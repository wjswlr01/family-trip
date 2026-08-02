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
    // 이론적으로 signup 이 profiles 를 함께 만들지만, 누락된 경우 안내
    return (
      <div className="flex flex-col gap-4 px-5 py-6">
        <h1 className="text-xl font-semibold">프로필을 찾을 수 없습니다</h1>
        <p className="text-sm text-zinc-500">
          관리자에게 문의하거나 다시 가입해 주세요.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-5 py-6">
      <header className="flex items-center gap-2">
        <Link
          href="/home"
          aria-label="뒤로가기"
          className="grid h-9 w-9 place-items-center rounded-full text-zinc-600 hover:bg-zinc-100"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold">마이페이지</h1>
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
