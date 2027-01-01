"use client";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { BoardText } from "@/components/ui/BoardText";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import { compressImage } from "@/lib/image-compress";
import type { BoardPost, BoardComment } from "@/types/board";
import { boardRoot, photoUrl } from "./teams";
import s from "./board.module.css";

type Props = { team: string; name?: string; admin: boolean; page: number };
const notice = "모든 홈페이지 회원에게 이름과 사진이 공개됩니다.";
const pending = "글과 댓글 작성은 담당자에게 실명 확인을 요청해 주세요.";

async function submit(team: string, body: object) {
  const photo = body instanceof File;
  const response = await fetch(boardRoot + "/" + team + "/submit", {
    method: "POST",
    headers: {
      "x-thai-board": "1",
      "Content-Type": photo ? body.type : "application/json",
    },
    body: photo ? body : JSON.stringify(body),
  });
  if (response.redirected) throw Error("로그인 후 다시 시도해 주세요.");
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.error || "저장하지 못했습니다. 다시 시도해 주세요.");
  return result;
}

function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function run(operation: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, run, message: error ? <p role="alert">{error}</p> : null };
}

type Photo = { src: string; id?: string; file?: File; error?: string };
function Editor({
  team,
  name,
  post,
  close,
}: {
  team: string;
  name: string;
  post?: BoardPost;
  close: () => void;
}) {
  const router = useRouter();
  const { busy, run, message } = useSave();
  const [photos, setPhotos] = useState<Photo[]>(
    () =>
      post?.images.map((id) => ({ id, src: photoUrl(team, post.id, id) })) ??
      [],
  );
  const previews = useRef(new Set<string>());
  const requestId = useRef(post?.id);
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const [warning, warn] = useState("");
  function add(files: File[]) {
    if (files.length + photos.length > 10)
      return warn("사진은 최대 10장까지 첨부할 수 있습니다.");
    warn("");
    const next: Photo[] = [];
    for (const file of files) {
      if (
        file.size > 50 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
          file.type,
        )
      ) {
        warn(
          file.name +
            "은 지원되지 않습니다. 50MB 이하 JPG, PNG, WebP, GIF를 선택해 주세요.",
        );
        continue;
      }
      const src = URL.createObjectURL(file);
      previews.current.add(src);
      next.push({ file, src });
    }
    setPhotos([...photos, ...next]);
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void run(async () => {
      const batch = [...photos];
      for (const [i, item] of batch.entries()) {
        if (item.id || !item.file) continue;
        try {
          const file =
            item.file.size > 4 * 1024 * 1024
              ? (await compressImage(item.file, 4 * 1024 * 1024)).file
              : item.file;
          const { id } = await submit(team, file);
          batch[i] = { src: item.src, id };
        } catch {
          batch[i] = { ...item, error: "사진 업로드 실패" };
        }
        setPhotos([...batch]);
      }
      if (batch.some((item) => !item.id))
        throw Error(
          "실패한 사진을 빼거나 다시 등록해 주세요. 성공한 사진은 유지됩니다.",
        );
      requestId.current ??= crypto.randomUUID();
      await submit(team, {
        action: post ? "edit" : "create",
        id: requestId.current,
        version: post?.updatedAt,
        title: form.get("title"),
        content: form.get("content"),
        images: batch.map((item) => item.id),
      });
      close();
      if (!post) router.push(boardRoot + "/" + team + "/" + requestId.current);
      router.refresh();
    });
  }
  return (
    <form onSubmit={save}>
      <fieldset disabled={busy}>
        <h2>{post ? "글 수정" : "새 글"}</h2>
        <strong>{name}</strong>
        <p>{notice}</p>
        <input
          required
          name="title"
          aria-label="제목"
          placeholder="제목"
          maxLength={150}
          defaultValue={post?.title}
        />
        <textarea
          required
          name="content"
          aria-label="본문"
          placeholder="준비 상황을 공유해 주세요."
          rows={7}
          maxLength={30000}
          defaultValue={post?.content}
        />
        <strong>사진 {photos.length}/10</strong>
        <input
          type="file"
          multiple
          aria-label="사진 첨부"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        {warning && <p role="alert">{warning}</p>}
        <div className={s.photos}>
          {photos.map((item, i) => (
            <div key={item.src}>
              <Image
                unoptimized
                width={240}
                height={240}
                src={item.src}
                alt={"사진 " + (i + 1)}
              />
              {item.error && <p role="alert">{item.error}</p>}
              <button
                type="button"
                onClick={() => {
                  setPhotos(photos.filter((p) => p !== item));
                  if (item.file || previews.current.has(item.src))
                    URL.revokeObjectURL(item.src);
                }}
              >
                사진 제거
              </button>
            </div>
          ))}
        </div>
        {message}
        <button type="submit">{busy ? "저장 중…" : "등록"}</button>
        <button type="button" onClick={close}>
          취소
        </button>
      </fieldset>
    </form>
  );
}

export function BoardControls({ team, name, admin }: Props) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState("");
  const { busy, run, message } = useSave();
  const router = useRouter();
  function verify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const email = String(fields.get("email")).trim();
    const realName = String(fields.get("name")).trim();
    if (
      !confirm(
        email +
          " 회원의 실명 확인을 " +
          (realName ? realName + " 이름으로 저장" : "취소") +
          "하시겠습니까?",
      )
    )
      return;
    setStatus("");
    void run(async () => {
      await submit(team, { action: "verify", email, name: realName });
      setStatus("처리했습니다.");
      form.reset();
      router.refresh();
    });
  }
  return (
    <section className={s.form}>
      {admin && (
        <details>
          <summary>회원 실명 관리</summary>
          <form onSubmit={verify}>
            <p>
              회원 계정과 실명을 대조한 후 저장하세요. 이름을 비우면 확인이
              취소됩니다.
            </p>
            <input
              required
              type="email"
              name="email"
              placeholder="가입 이메일"
              aria-label="가입 이메일"
            />
            <input
              name="name"
              placeholder="확인한 실명"
              aria-label="확인한 실명"
              maxLength={60}
            />
            <button disabled={busy} type="submit">
              저장
            </button>
            {message}
            <p role="status">{status}</p>
          </form>
        </details>
      )}
      {!name ? (
        <p>{pending}</p>
      ) : editing ? (
        <Editor team={team} name={name} close={() => setEditing(false)} />
      ) : (
        <button className={s.primary} onClick={() => setEditing(true)}>
          글쓰기
        </button>
      )}
    </section>
  );
}

export function Detail({
  team,
  name,
  page,
  post,
  comments,
  editable,
}: Props & { post: BoardPost; comments: BoardComment[]; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  const [index, setIndex] = useState(-1);
  const router = useRouter();
  const { busy, run, message } = useSave();
  const commentId = useRef<string | undefined>(undefined);
  const slides = post.images.map((id, i) => ({
    src: photoUrl(team, post.id, id),
    alt: "첨부 사진 " + (i + 1),
  }));
  function remove(comment?: BoardComment) {
    if (
      !confirm(comment ? "댓글을 삭제할까요?" : "글과 사진, 댓글을 삭제할까요?")
    )
      return;
    void run(async () => {
      await submit(
        team,
        comment
          ? { action: "deleteComment", id: comment.id, post: post.id }
          : { action: "deletePost", id: post.id },
      );
      if (!comment) router.replace(boardRoot + "/" + team + "?page=" + page);
      router.refresh();
    });
  }
  function reply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const content = String(new FormData(form).get("content")).trim();
    if (!content) return;
    void run(async () => {
      commentId.current ??= crypto.randomUUID();
      await submit(team, {
        action: "comment",
        id: commentId.current,
        post: post.id,
        content,
      });
      commentId.current = undefined;
      form.reset();
      router.refresh();
    });
  }
  return (
    <div className={s.form}>
      <section>
        {editing && name ? (
          <Editor
            name={name}
            team={team}
            post={post}
            close={() => setEditing(false)}
          />
        ) : (
          <>
            <h2>{post.title}</h2>
            <span className={s.meta}>
              {post.authorName} ·{" "}
              {new Date(post.createdAt).toLocaleString("ko-KR", {
                timeZone: "Asia/Seoul",
              })}
            </span>
            <article><BoardText>{post.content}</BoardText></article>
            <div className={s.photos}>
              {slides.map((slide, i) => (
                <button
                  className={s.picture}
                  key={slide.src}
                  onClick={() => setIndex(i)}
                >
                  <Image
                    unoptimized
                    width={380}
                    height={380}
                    src={slide.src}
                    alt={slide.alt}
                  />
                </button>
              ))}
            </div>
            {index >= 0 && (
              <Lightbox
                open
                index={index}
                close={() => setIndex(-1)}
                slides={slides}
                plugins={[Zoom]}
              />
            )}
            {editable && name && (
              <button disabled={busy} onClick={() => setEditing(true)}>
                수정
              </button>
            )}
            {post.canDelete && (
              <button disabled={busy} onClick={() => remove()}>
                글 삭제
              </button>
            )}
          </>
        )}
      </section>
      <section>
        <h2>댓글 {comments.length}</h2>
        {comments.map((c) => (
          <div className={s.reply} key={c.id}>
            {c.canDelete && (
              <button disabled={busy} onClick={() => remove(c)}>
                삭제
              </button>
            )}
            <strong>{c.authorName}</strong>
            <span className={s.meta}>
              {new Date(c.createdAt).toLocaleString("ko-KR", {
                timeZone: "Asia/Seoul",
              })}
            </span>
            <article><BoardText>{c.content}</BoardText></article>
          </div>
        ))}
        {message}
        {name ? (
          <form onSubmit={reply}>
            <strong>{name}</strong>
            <p>{notice}</p>
            <textarea
              disabled={busy}
              required
              name="content"
              maxLength={1000}
              placeholder="댓글을 남겨 주세요."
              aria-label="댓글"
            />
            <button type="submit" disabled={busy}>
              댓글 등록
            </button>
          </form>
        ) : (
          <p>{pending}</p>
        )}
      </section>
    </div>
  );
}
