-- As before, but a helper of the family can ask too: when they use the last of something, the
-- adults must hear about it. It still returns only the adults' browsers, and does not say whose.
-- `forget_push_subscriptions` stays for adults only, or a helper could turn their notifications off.
create or replace function private.family_push_subscriptions(p_family_group_id uuid)
returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.family_members m on m.user_id = s.user_id
  where m.family_group_id = p_family_group_id
    and m.role in ('owner', 'member')
    and exists (
      select from public.family_members
      where family_group_id = p_family_group_id and user_id = (select auth.uid())
    )
$$;
