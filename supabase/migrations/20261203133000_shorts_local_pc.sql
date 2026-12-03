-- Keep legacy Actions attempts and all review/publication records.
alter table public.shorts_job_attempts
  add column execution_mode text not null default 'github_actions'
    check (execution_mode in ('github_actions','church_pc')),
  add column lease_id uuid,
  add column lease_until timestamptz,
  add constraint shorts_pc_no_github_identity
    check (execution_mode <> 'church_pc' or (github_run_id is null and github_run_attempt is null));

create table public.shorts_pc_device (
  id boolean primary key default true check (id),
  code_hash text,
  code_until timestamptz,
  token_hash text,
  last_seen timestamptz,
  routing text not null default 'legacy' check(routing in ('legacy','pilot','pc')),
  pilot_video_id text check(pilot_video_id ~ '^[A-Za-z0-9_-]{11}$')
);
alter table public.shorts_pc_device enable row level security;
revoke all on public.shorts_pc_device from public, anon, authenticated;
grant select, insert, update on public.shorts_pc_device to service_role;
insert into public.shorts_pc_device (id) values (true);

-- Scope the old claim to legacy jobs at the database boundary.
create or replace function public.shorts_claim_attempt(p_attempt uuid,p_run text,p_run_attempt int)
returns boolean language plpgsql set search_path='' as $$
declare a public.shorts_job_attempts;
begin
  if p_run='' or p_run_attempt<1 then return false; end if;
  select * into a from public.shorts_job_attempts where id=p_attempt for update;
  if not found or a.status<>'queued' or a.execution_mode<>'github_actions' then return false; end if;
  if not exists(select 1 from public.shorts_jobs where id=a.job_id and active_attempt_id=a.id) then return false; end if;
  update public.shorts_job_attempts set status='running',github_run_id=p_run,github_run_attempt=p_run_attempt,
    started_at=now(),heartbeat_at=now(),error_code=null,error_message=null where id=a.id;
  return true;
end $$;

create function public.shorts_pc_enqueue(p_request jsonb, p_job uuid)
returns jsonb language plpgsql set search_path='' as $$
declare result jsonb; a public.shorts_job_attempts;
begin
  perform pg_advisory_xact_lock(hashtext('shorts_transition'));
  if p_job is null then
    select t.* into a from public.shorts_job_attempts t join public.shorts_jobs j on j.active_attempt_id=t.id
      where j.video_id=p_request->>'videoId' and t.execution_mode='church_pc' and t.status in ('queued','running');
    if found then
      return jsonb_build_object('jobId',a.job_id,'attemptId',a.id,'status','pending');
    end if;
    result := public.shorts_create_generation(p_request);
  else
    a := public.shorts_create_attempt(p_job);
    result := jsonb_build_object('jobId',p_job,'attemptId',a.id,'status','pending');
  end if;
  update public.shorts_job_attempts set execution_mode='church_pc'
    where id=(result->>'attemptId')::uuid;
  return result;
end $$;

create function public.shorts_pc_work(p_token text, p_action text, p_data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  a public.shorts_job_attempts; j public.shorts_jobs; clip jsonb;
  lease uuid; attempt uuid; next_stage text; rendered_count integer;
begin
  -- Serialize concurrent calls by the one registered PC, including registration rotations.
  perform 1 from public.shorts_pc_device where id and token_hash=p_token for update;
  if not found then return jsonb_build_object('state','device_unauthorized'); end if;
  update public.shorts_pc_device set last_seen=now() where id;

  if p_action='claim' then
    if exists(select 1 from public.shorts_job_attempts
      where execution_mode='church_pc' and status='running' and lease_until>now()) then
      return jsonb_build_object('state','ok','job',null);
    end if;
    select t.* into a from public.shorts_job_attempts t join public.shorts_jobs q on q.active_attempt_id=t.id
      where t.execution_mode='church_pc' and (t.status='queued' or (t.status='running' and t.lease_until<=now()))
      order by t.created_at, t.id limit 1 for update of t skip locked;
    if not found then return jsonb_build_object('state','ok','job',null); end if;
    lease := gen_random_uuid();
    update public.shorts_job_attempts set status='running',stage='downloading',lease_id=lease,
      lease_until=now()+interval '2 minutes',heartbeat_at=now(),started_at=coalesce(started_at,now())
      where id=a.id;
    update public.shorts_jobs set status='downloading',updated_at=now() where id=a.job_id returning * into j;
    return jsonb_build_object('state','ok','job',jsonb_build_object(
      'attemptId',a.id,'jobId',a.job_id,'lease',lease,'videoId',j.video_id,'count',j.highlight_count));
  end if;

  attempt := (p_data->>'attemptId')::uuid;
  lease := (p_data->>'lease')::uuid;
  select * into a from public.shorts_job_attempts where id=attempt for update;
  if not found or a.execution_mode<>'church_pc' or a.lease_id is distinct from lease then
    return jsonb_build_object('state','lease_lost');
  end if;
  if p_action in ('complete','check_complete') and a.status='succeeded' then
    return jsonb_build_object('state','done');
  end if;
  if a.status<>'running' or a.lease_until<=now() or not exists(
    select 1 from public.shorts_jobs where id=a.job_id and active_attempt_id=a.id
  ) then return jsonb_build_object('state','lease_lost'); end if;

  if p_action in ('heartbeat','upload','check_complete') then
    update public.shorts_job_attempts set lease_until=now()+interval '2 minutes',heartbeat_at=now()
      where id=attempt;
  elsif p_action='stage' then
    next_stage := p_data->>'stage';
    if next_stage not in ('downloading','transcribing','selecting','editing','uploading') then
      raise exception 'invalid_stage';
    end if;
    update public.shorts_job_attempts set stage=next_stage,lease_until=now()+interval '2 minutes',
      heartbeat_at=now(),transcription_source=case when next_stage='transcribing' then 'faster-whisper' else transcription_source end
      where id=attempt;
    update public.shorts_jobs set status=case when next_stage='uploading' then 'editing' else next_stage end,
      updated_at=now() where id=a.job_id;
  elsif p_action='fail' then
    perform public.shorts_finish_attempt(attempt,null,null,false,p_data->>'reason',p_data->>'message');
  elsif p_action='complete' then
    select * into j from public.shorts_jobs where id=a.job_id;
    rendered_count := jsonb_array_length(p_data->'clips');
    if rendered_count is null or rendered_count<1 or rendered_count>j.highlight_count then
      raise exception 'invalid_clip_count';
    end if;
    for clip in select value from jsonb_array_elements(p_data->'clips') loop
      perform public.shorts_save_clip(attempt,null,null,clip);
    end loop;
    perform public.shorts_finish_attempt(attempt,null,null,true);
    if rendered_count<j.highlight_count then
      update public.shorts_job_attempts set error_code='candidate_shortfall',
        error_message=format('요청 %s개 중 %s개 제작. 길이·중복·문장 경계 기준을 통과한 후보만 생성했습니다.',j.highlight_count,rendered_count)
        where id=attempt;
    end if;
  else
    raise exception 'invalid_worker_action';
  end if;
  return jsonb_build_object('state','ok','jobId',a.job_id);
end $$;

revoke all on function public.shorts_pc_enqueue(jsonb,uuid), public.shorts_pc_work(text,text,jsonb)
from public, anon, authenticated;
grant execute on function public.shorts_pc_enqueue(jsonb,uuid), public.shorts_pc_work(text,text,jsonb)
to service_role;
