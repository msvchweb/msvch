-- Apply once before enabling the pilot. The web server checks membership on each request.
begin;
create table public.thai27_names (
  id uuid primary key references public.profiles on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  verified_by uuid references public.profiles on delete set null,
  verified_at timestamptz not null default now()
);
create table public.thai27_posts (
  id uuid primary key,
  board_id text not null,
  author_id uuid not null,
  author_name text not null,
  title text not null check(length(trim(title)) between 1 and 150),
  content text not null check(length(trim(content)) between 1 and 30000),
  images uuid[] not null default '{}' check(cardinality(images)<=10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index thai27_feed on public.thai27_posts(board_id,created_at desc,id desc);
create table public.thai27_comments (
  id uuid primary key,
  post_id uuid not null references public.thai27_posts on delete cascade,
  author_id uuid not null,
  author_name text not null,
  content text not null check(length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index thai27_replies on public.thai27_comments(post_id,created_at);
create table public.thai27_photos (
  id uuid primary key default gen_random_uuid(),
  board_id text not null,
  author_id uuid not null,
  post_id uuid references public.thai27_posts on delete set null,
  expires_at timestamptz default now() + interval '24 hours'
);
create index thai27_cleanup on public.thai27_photos(expires_at);
create index thai27_attachments on public.thai27_photos(post_id);
alter table public.thai27_names enable row level security;
alter table public.thai27_posts enable row level security;
alter table public.thai27_comments enable row level security;
alter table public.thai27_photos enable row level security;
revoke all on public.thai27_names, public.thai27_posts, public.thai27_comments, public.thai27_photos from public,anon,authenticated;
grant select,insert,update,delete on public.thai27_names, public.thai27_posts, public.thai27_comments, public.thai27_photos to service_role;

create function public.thai27_stamp_name() returns trigger language plpgsql set search_path = '' as $$
begin
  select name into strict new.author_name from public.thai27_names where id=new.author_id for share;
  return new;
end $$;
create trigger thai27_post_name before insert on public.thai27_posts for each row execute function public.thai27_stamp_name();
create trigger thai27_comment_name before insert on public.thai27_comments for each row execute function public.thai27_stamp_name();

-- Claim only this author's drafts or the photos already attached to this post.
create function public.thai27_attach() returns trigger language plpgsql set search_path = '' as $$
declare attached integer;
begin
  if tg_op <> 'INSERT' then
    update public.thai27_photos set post_id=null, expires_at=now()
    where post_id=old.id and (tg_op='DELETE' or not (id=any(new.images)));
  end if;
  if tg_op <> 'DELETE' then
    update public.thai27_photos set post_id=new.id, expires_at=null
    where id=any(new.images) and author_id=new.author_id and board_id=new.board_id
      and (post_id=new.id or (post_id is null and expires_at>now()));
    get diagnostics attached = row_count;
    if attached<>cardinality(new.images) then raise exception 'invalid photo selection'; end if;
  end if;
  return old;
end $$;
create trigger thai27_claim after insert or update of images on public.thai27_posts for each row execute function public.thai27_attach();
create trigger thai27_release before delete on public.thai27_posts for each row execute function public.thai27_attach();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('thai27-photos','thai27-photos',false,5242880,array['image/webp']);
commit;
