import type { LowStockNotifier, PantryItem } from '@avraverse/pantry';
import type { SupabaseClient } from '@supabase/supabase-js';
import { after } from 'next/server';
import type { Translate } from '@/i18n';
import { sendPush } from '@/lib/send-push';

/**
 * Sends a push notification to the person who used the item up. It goes out after the answer, so
 * the screen never waits for it, and a failure is only logged.
 */
export class PushLowStockNotifier implements LowStockNotifier {
  constructor(
    private readonly supabase: SupabaseClient,
    private readonly userId: string,
    private readonly t: Translate,
  ) {}

  notify(item: PantryItem): void {
    const { supabase, userId, t } = this;
    const message = {
      title: t('Stock bajo'),
      body: t('{name} está por agotarse ({count} {unit} restantes)', {
        name: item.name,
        count: item.stock,
        unit: item.unit ?? t('unidades'),
      }),
      url: '/',
    };
    after(async () => {
      try {
        await sendPush(supabase, userId, message);
      } catch (error) {
        console.error('[push] The low-stock notification was not sent:', error);
      }
    });
  }
}
