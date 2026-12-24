import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendPush } from './send-push';

const { sendNotification } = vi.hoisted(() => ({ sendNotification: vi.fn() }));
vi.mock('@/lib/webpush', () => ({ getWebPush: () => ({ sendNotification }) }));

const message = { title: 'Low', body: 'Milk', url: '/' };
const removed = vi.fn();

const supabaseWith = (...ids: string[]) =>
  ({
    from: () => ({
      select: () => ({
        eq: async () => ({
          data: ids.map((id) => ({ endpoint: id, p256dh: 'key', auth: 'secret' })),
          error: null,
        }),
      }),
      delete: () => ({
        in: async (_column: string, endpoints: string[]) => {
          removed(endpoints);
          return { error: null };
        },
      }),
    }),
  }) as unknown as SupabaseClient;

describe('sendPush', () => {
  beforeEach(() => vi.resetAllMocks());

  it('sends the message to every browser of the person', async () => {
    await sendPush(supabaseWith('phone', 'laptop'), 'user-1', message);
    expect(sendNotification.mock.calls.map(([target]) => target.endpoint)).toEqual([
      'phone',
      'laptop',
    ]);
    expect(removed).not.toHaveBeenCalled();
  });

  it('forgets only the browsers that are gone, and still reaches the others', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failures: Record<string, number> = { old: 410, unknown: 404, busy: 503 };
    sendNotification.mockImplementation(async ({ endpoint }: { endpoint: string }) => {
      if (endpoint in failures) throw { statusCode: failures[endpoint] };
    });
    await sendPush(supabaseWith('old', 'unknown', 'busy', 'phone'), 'user-1', message);
    expect(sendNotification).toHaveBeenCalledTimes(4);
    expect(removed).toHaveBeenCalledExactlyOnceWith(['old', 'unknown']);
    consoleError.mockRestore();
  });
});
