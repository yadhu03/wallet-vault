create table public.wallets (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision integer not null check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 950000)
);
alter table public.wallets enable row level security;
revoke all on table public.wallets from public, anon, authenticated;
grant select, insert on table public.wallets to authenticated;
grant update (revision, payload) on table public.wallets to authenticated;
create policy wallet_select_own on public.wallets for select to authenticated using ((select auth.uid()) = owner);
create policy wallet_insert_own on public.wallets for insert to authenticated with check ((select auth.uid()) = owner);
create policy wallet_update_own on public.wallets for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
