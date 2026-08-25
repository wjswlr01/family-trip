import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { BudgetView } from './budget-view';

export default async function BudgetPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: members } = await supabase
    .from('profiles')
    .select('id, nickname, color, avatar_url')
    .order('created_at', { ascending: true });

  return <BudgetView userId={user.id} members={members ?? []} />;
}
