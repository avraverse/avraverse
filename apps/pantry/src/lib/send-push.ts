import type { SupabaseClient } from '@supabase/supabase-js';
import { getWebPush } from '@/lib/webpush';

export interface PushMessage {
  title: string;
  body: string;
  /** The page that opens when the person taps the notification. */
  url: string;
}

/** What a push service answers when the browser no longer has the subscription. */
const GONE = [404, 410];

/** Sends a message to every browser where the person turned notifications on. */
export async function sendPush(
  supabase: SupabaseClient,
  userId: string,
  message: PushMessage,
): Promise<void> {
  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  const subscriptions = (data ?? []) as { endpoint: string; p256dh: string; auth: string }[];
  if (subscriptions.length === 0) return;

  const webPush = getWebPush();
  const gone: string[] = [];
  await Promise.all(
    subscriptions.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await webPush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message));
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status !== undefined && GONE.includes(status)) gone.push(endpoint);
        // The endpoint is private to the person, so only the status is logged.
        else console.error('[push] A browser did not get the notification:', status ?? error);
      }
    }),
  );

  if (gone.length > 0) {
    const { error: deleteError } = await supabase
      .from('push_subscriptions')
      .delete()
      .in('endpoint', gone);
    if (deleteError) throw new Error(deleteError.message);
  }
}
