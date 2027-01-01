-- Run after thai27.sql and thai27-boards.sql. Existing registrations are preserved.
begin;
grant select, insert, update, delete on public.thai27_members to service_role;

create or replace function public.thai27_save_member(
  actor uuid, target uuid, expected jsonb, membership jsonb, board_name text
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  current_member jsonb;
  current_name text;
  member_name text := btrim(membership->>'name');
  group_no integer := (membership->>'team_no')::integer;
begin
  if not exists (select 1 from public.profiles where id = actor and role in ('admin','master')) then
    raise insufficient_privilege;
  end if;
  perform 1 from public.profiles where id = target for update;
  if not found then raise no_data_found; end if;
  select to_jsonb(m) - 'id' into current_member from public.thai27_members m where id = target for update;
  select name into current_name from public.thai27_names where id = target for update;
  if expected is distinct from jsonb_build_object('member',current_member,'boardName',current_name) then
    raise exception 'stale membership' using errcode = '40001';
  end if;

  if membership is null then
    delete from public.thai27_members where id = target;
  else
    if member_name is null or length(member_name) not between 1 and 60 or group_no not between 1 and 3 then
      raise exception 'invalid member';
    end if;
    insert into public.thai27_members(id,name,team_no,leader,manager)
    values(target,member_name,group_no,(membership->>'leader')::boolean,(membership->>'manager')::boolean)
    on conflict(id) do update set name=excluded.name, team_no=excluded.team_no,
      leader=excluded.leader, manager=excluded.manager;
  end if;

  if board_name is distinct from current_name then
    if board_name is null then
      delete from public.thai27_names where id=target;
    else
      insert into public.thai27_names(id,name,verified_by)
      values(target,btrim(board_name),actor)
      on conflict(id) do update set name=excluded.name, verified_by=actor, verified_at=now();
    end if;
  end if;
end $$;
revoke all on function public.thai27_save_member(uuid,uuid,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.thai27_save_member(uuid,uuid,jsonb,jsonb,text) to service_role;
commit;
