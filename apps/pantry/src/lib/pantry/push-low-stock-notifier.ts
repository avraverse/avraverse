import type { LowStockNotifier, StockLevel } from '@avraverse/pantry';
import type { SupabaseClient } from '@supabase/supabase-js';
import { after } from 'next/server';
import type { Translate } from '@/i18n';
import { roundAmount } from '@/lib/round-amount';
import { sendPush } from '@/lib/send-push';

/**
 * Sends a push notification to everyone in the family. It goes out after the answer, so the screen
 * never waits for it, and a failure is only logged. The text is in the language of the person who
 * used the item up, because nobody's language is saved.
 */
export class PushLowStockNotifier implements LowStockNotifier {
  constructor(
    private readonly supabase: SupabaseClient,
    private readonly familyGroupId: string,
    private readonly t: Translate,
  ) {}

  notify(item: StockLevel): void {
    const { supabase, familyGroupId, t } = this;
    const message = {
      title: t('Stock bajo'),
      body: t('{name} está por agotarse ({count} {unit} restantes)', {
        name: item.name,
        count: roundAmount(item.stock),
        unit: item.unit ?? t('unidades'),
      }),
      url: '/',
    };
    after(async () => {
      try {
        await sendPush(supabase, familyGroupId, message);
      } catch (error) {
        console.error('[push] The low-stock notification was not sent:', error);
      }
    });
  }
}
