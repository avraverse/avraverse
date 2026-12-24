import type { LowStockNotifier, PantryItem } from '@avraverse/pantry';
import type { Translate } from '@/i18n';

/** Sends a push notification to the person who used the item up. It never waits and never fails. */
export class PushLowStockNotifier implements LowStockNotifier {
  constructor(
    private readonly userId: string,
    private readonly t: Translate,
  ) {}

  notify(item: PantryItem): void {
    const { t } = this;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
    fetch(`${appUrl}/api/push/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: this.userId,
        payload: {
          title: t('Stock bajo'),
          body: t('{name} está por agotarse ({count} {unit} restantes)', {
            name: item.name,
            count: item.stock,
            unit: item.unit ?? t('unidades'),
          }),
          url: '/products',
        },
      }),
    }).catch(() => {
      // Notification failure must never break the consume action
    });
  }
}
