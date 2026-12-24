import { revalidatePath } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { membership } from '@/test/membership';
import { calls, supabaseWith } from '@/test/supabase';
import {
  cancelInvitationAction,
  changeAreasAction,
  inviteAction,
  leaveHomeAction,
  removePersonAction,
} from './actions';

vi.mock('@/lib/supabase/server');
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

// Who may do each of these is tested in `supabase`.

const family = { data: [membership('family-1')] };
/** What was asked after finding the person's home. */
const asked = () => calls.slice(calls.findIndex(([method]) => method === 'order') + 1);

function invite(email: string, role: string, ...areas: string[]) {
  const form = new FormData();
  form.set('email', email);
  form.set('role', role);
  for (const area of areas) form.append('areas', area);
  return inviteAction(form);
}

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
});

describe('inviteAction', () => {
  it.each([
    ['member', [], []],
    // An adult never has areas, and an unknown one is dropped.
    ['member', ['kitchen'], []],
    ['helper', ['cleaning', 'money'], ['cleaning']],
  ])('invites a %s with the areas %j', async (role, chosen, saved) => {
    supabaseWith([family, { data: 'invitation-1' }]);
    expect(await invite(' Ana@Example.com', role, ...chosen)).toEqual({});
    expect(asked()).toEqual([
      [
        'rpc',
        'invite_to_family_group',
        {
          p_family_group_id: 'family-1',
          p_email: 'ana@example.com',
          p_role: role,
          p_helper_areas: saved,
        },
      ],
    ]);
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it.each([
    ['ana', 'member', 'Ese correo no parece válido.'],
    ['ana@example.com', 'helper', 'Elegí al menos un área.'],
  ])('explains what is wrong with %s as a %s', async (email, role, error) => {
    supabaseWith([family]);
    expect(await invite(email, role)).toEqual({ error });
    expect(asked()).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('explains why the database said no', async () => {
    supabaseWith([family, { error: { message: 'already-in-the-family' } }]);
    expect(await invite('ana@example.com', 'member')).toEqual({
      error: 'Esa persona ya está en tu hogar.',
    });
  });
});

describe('the other actions', () => {
  it('change the areas of a helper, and never leave them without one', async () => {
    supabaseWith([family]);
    expect(await changeAreasAction('user-2', ['kitchen'])).toEqual({});
    expect(asked()).toContainEqual(['update', { helper_areas: ['kitchen'] }]);
    expect(asked()).toContainEqual(['eq', 'user_id', 'user-2']);
    supabaseWith([family]);
    expect(await changeAreasAction('user-2', [])).toEqual({ error: 'Elegí al menos un área.' });
  });

  it('remove someone else, or the person who leaves', async () => {
    supabaseWith([family]);
    await removePersonAction('user-2');
    expect(asked().slice(-2)).toEqual([
      ['eq', 'family_group_id', 'family-1'],
      ['eq', 'user_id', 'user-2'],
    ]);
    calls.length = 0;
    supabaseWith([family]);
    await leaveHomeAction();
    expect(asked().at(-1)).toEqual(['eq', 'user_id', 'user-1']);
  });

  it('cancel an invitation', async () => {
    supabaseWith([family]);
    expect(await cancelInvitationAction('invitation-1')).toEqual({});
    expect(asked()).toEqual([['delete'], ['eq', 'id', 'invitation-1']]);
  });
});
