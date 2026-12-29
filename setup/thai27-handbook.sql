-- 교회 Supabase 프로젝트의 SQL Editor에서 한 번 실행한다. (setup/thai27.sql 이후)
-- 등록된 선교팀원이 비공개 보관함 thai27에서 핸드북 본문과 악보를 읽게 한다.
--   handbook.json      팀원용 전체 본문
--   scores.json        곡별 악보 장수와 조성
--   scores/01-1.webp   악보 (곡 번호-장 번호)
begin;
drop policy if exists thai27_read on storage.objects;
create policy thai27_read on storage.objects for select to authenticated
using (
  bucket_id = 'thai27'
  and (name in ('mission.json', 'handbook.json', 'scores.json') or name like 'scores/%')
  and exists (select 1 from public.thai27_members where id = auth.uid())
);
commit;
