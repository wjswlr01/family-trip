import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { BottomTabs } from '@/components/bottom-tabs';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Middleware 가 라우트를 보호하지만, RSC 레이어에서도 방어적으로 재검증.
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-zinc-50">
      <main className="flex-1 pb-2">{children}</main>
      <BottomTabs />
    </div>
  );
}
