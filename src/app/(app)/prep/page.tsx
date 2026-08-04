import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PrepView } from './prep-view';

export default async function PrepPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: members } = await supabase
    .from('profiles')
    .select('id, nickname, color, avatar_url')
    .order('created_at', { ascending: true });

  return <PrepView userId={user.id} members={members ?? []} />;
}
