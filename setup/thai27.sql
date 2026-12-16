-- Execute once in the church Supabase project. Private bucket only.
begin;
create table public.thai27_members (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null, team_no int check(team_no between 1 and 4),
 leader boolean not null default false, manager boolean not null default false,
 check (not leader or team_no is not null)
);
alter table public.thai27_members enable row level security;
revoke all on public.thai27_members from anon,authenticated;
grant select on public.thai27_members to authenticated;
create policy thai27_self on public.thai27_members for select to authenticated using (id=auth.uid());
insert into storage.buckets(id,name,public) values ('thai27','thai27',false);
create policy thai27_read on storage.objects for select to authenticated
using (bucket_id='thai27' and name='mission.json' and exists(select 1 from public.thai27_members where id=auth.uid()));
create table public.thai27_roll(
 stop text not null check(stop ~ '^[0-5]-[0-9]$'), team_no int not null check(team_no between 1 and 4),
 person text not null, state text not null check(state in ('미확인','확인','확인 필요')),
 primary key(stop,team_no,person)
);
alter table public.thai27_roll enable row level security;
revoke all on public.thai27_roll from anon,authenticated;
grant select,insert,update on public.thai27_roll to authenticated;
create policy thai27_group on public.thai27_roll for all to authenticated using (
 exists(select 1 from public.thai27_members m where m.id=auth.uid()
 and (m.manager or (m.leader and m.team_no=thai27_roll.team_no))));
commit;