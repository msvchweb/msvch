import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { toBoardPostDto, toBoardCommentDto } from "@/lib/boards";
import { viewer } from "../../server";
import { boardRoot } from "../../teams";
import { BoardControls, Detail } from "../../ui";
import s from "../../../guide.module.css";
import b from "../../board.module.css";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ team: string; path?: string[] }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { team, path = [] } = await params;
  const [post] = path;
  if (path.length > 1 || (post && !z.uuid().safeParse(post).success))
    notFound();
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .catch(1)
    .parse((await searchParams).page);
  const base = boardRoot + "/" + team;
  const suffix = "?page=" + page;
  const { db, id, name, admin, label } = await viewer(
    team,
    (post ? "/" + post : "") + suffix,
  );
  const props = { team, name, admin, page };
  const start = (page - 1) * 20;
  const query = db
    .from("thai27_posts")
    .select("*,thai27_comments(count)")
    .eq("board_id", team);
  const { data } = await (
    post
      ? query.eq("id", post)
      : query
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(start, start + 20)
  ).throwOnError();
  const rows = data.map((row) =>
    toBoardPostDto(row, row.thai27_comments[0].count, id, admin),
  );
  if (post && !rows.length) notFound();
  const replies = post
    ? (
        await db
          .from("thai27_comments")
          .select("*")
          .eq("post_id", post)
          .order("created_at")
          .throwOnError()
      ).data
    : [];
  return (
    <main className={s.wrap}>
      <header>
        <Link href={post ? base + suffix : "/mission/thailand-2027?tab=teams"}>
          ← {post ? "글 목록" : "내 팀"}
        </Link>
        <h1>{label}</h1>
        <small>태국 단기선교 · 팀 게시판</small>
      </header>
      {post ? (
        <Detail
          {...props}
          key={post}
          editable={rows[0].authorId === id}
          post={rows[0]}
          comments={replies.map((row) => toBoardCommentDto(row, id, admin))}
        />
      ) : (
        <>
          <BoardControls {...props} />
          <section className={b.list}>
            {!rows.length && <p>아직 게시글이 없습니다.</p>}
            {rows.slice(0, 20).map((row) => (
              <Link key={row.id} href={base + "/" + row.id + suffix}>
                <strong>{row.title}</strong>
                <span>
                  {row.authorName} ·{" "}
                  {new Date(row.createdAt).toLocaleDateString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}{" "}
                  · 사진 {row.images.length} · 댓글 {row.commentCount}
                </span>
              </Link>
            ))}
            <div className={s.row}>
              {page > 1 && (
                <Link href={base + "?page=" + (page - 1)}>이전 글 목록</Link>
              )}
              {rows.length > 20 && (
                <Link href={base + "?page=" + (page + 1)}>다음 글 목록</Link>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
