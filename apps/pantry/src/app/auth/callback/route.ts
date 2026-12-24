import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/** Where Google sends the person back, with a code that is good for one session. */
export async function GET(request: Request): Promise<never> {
  const code = new URL(request.url).searchParams.get('code');
  if (!code) redirect('/login?error=google');

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error('[login] The code from Google was not accepted', error.message);
    redirect('/login?error=google');
  }
  redirect('/');
}
