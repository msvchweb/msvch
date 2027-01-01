"use client";
import { useState, useTransition, type FormEvent } from "react";
import { saveAccount, type Account } from "./actions";

const field =
  "mt-1 block w-full rounded-lg border border-gray-300 bg-white p-2.5 text-base";
const check = "size-4 accent-teal-700";

function Editor({
  account,
  close,
}: {
  account: Account;
  close: (message?: string) => void;
}) {
  const { id, member, boardName, email, profileName } = account;
  const [registered, register] = useState(!!member);
  const [approved, approve] = useState(!!boardName);
  const [leader, setLeader] = useState(member?.leader ?? false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const group = Number(form.get("group")) || null;
    if ((registered || approved) && !name)
      return setError("확인한 실명을 입력해 주세요.");
    const next = {
      member: registered
        ? { name, team_no: group, leader, manager: form.has("manager") }
        : null,
      boardName: approved ? name : null,
    };
    const changes = [
      email || profileName,
      registered
        ? "선교팀 등록 · " +
          name +
          " · " +
          (group ? group + "조" : "미배정") +
          (leader ? " 조장" : "") +
          (next.member?.manager ? " · 운영진" : "")
        : member
          ? "선교팀 등록 해제"
          : "선교팀 미등록",
      approved
        ? "게시판 실명 승인 · " + name
        : boardName
          ? "게시판 실명 승인 취소"
          : "게시판 미승인",
    ];
    if (!confirm(changes.join("\n") + "\n\n저장하시겠습니까?")) return;
    setError("");
    start(async () => {
      try {
        const result = await saveAccount({
          id,
          expected: { member, boardName },
          next,
        });
        if (result) setError(result);
        else
          close(
            (name || profileName || email) + " 회원의 권한을 저장했습니다.",
          );
      } catch {
        setError("저장 결과를 확인할 수 없습니다. 새로고침해 주세요.");
      }
    });
  }

  return (
    <form
      onSubmit={submit}
      className="border-t border-teal-100 bg-teal-50/50 p-4 sm:p-6"
    >
      <fieldset disabled={busy} className="grid gap-4 text-sm">
        <label className="flex items-center gap-2 font-semibold">
          <input
            type="checkbox"
            className={check}
            checked={registered}
            onChange={(e) => {
              register(e.target.checked);
              if (e.target.checked && !member) approve(true);
            }}
          />
          선교팀원 등록
        </label>
        <p className="text-gray-600">
          등록하면 팀원 명단, 숙소 배정, 상세 일정과 팀원용 핸드북을 볼 수
          있습니다.
        </p>
        <label className="flex items-center gap-2 font-semibold">
          <input
            type="checkbox"
            className={check}
            checked={approved}
            onChange={(e) => approve(e.target.checked)}
          />
          게시판 실명 승인
        </label>
        {(registered || approved) && (
          <label>
            확인한 실명
            <input
              className={field}
              name="name"
              required
              maxLength={60}
              defaultValue={member?.name || boardName || profileName}
            />
          </label>
        )}
        {approved && (
          <p className="text-gray-600">
            회원과 대조한 이름을 입력하세요. 새 글과 댓글에 이 이름이
            표시됩니다.
          </p>
        )}
        {registered && (
          <>
            <label>
              이동 조
              <select
                name="group"
                className={field}
                required={leader}
                defaultValue={member?.team_no ?? ""}
              >
                <option value="">미배정</option>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n}조
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                className={check}
                type="checkbox"
                checked={leader}
                onChange={(e) => setLeader(e.target.checked)}
              />
              조장 · 담당 조 인원 확인
            </label>
            <label className="flex items-center gap-2">
              <input
                className={check}
                type="checkbox"
                name="manager"
                defaultChecked={member?.manager}
              />
              운영진 · 모든 조 인원 확인
            </label>
            <p className="text-gray-600">
              이동 조는 개인별 표시와 집결 확인 권한에 적용됩니다. 핸드북의 조
              편성표는 원본에서 관리합니다.
            </p>
          </>
        )}
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-lg bg-teal-800 px-6 py-3 font-semibold text-white"
          >
            {busy ? "저장 중…" : "저장"}
          </button>
          <button
            type="button"
            className="rounded-lg border bg-white px-5"
            onClick={() => close()}
          >
            취소
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export default function Roster({ accounts }: { accounts: Account[] }) {
  const [query, setQuery] = useState("");
  const [onlyMembers, setOnly] = useState(false);
  const [selected, select] = useState("");
  const [notice, setNotice] = useState("");
  const visible = accounts.filter(
    (a) =>
      (!onlyMembers || a.member) &&
      [a.profileName, a.email, a.member?.name, a.boardName].some((value) =>
        value?.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <div className="mx-auto max-w-3xl text-gray-900">
      <h1 className="text-2xl font-bold">태국 선교팀 관리</h1>
      <p className="my-3 text-sm text-gray-600">
        전체 회원 {accounts.length}명 · 선교팀{" "}
        {accounts.filter((a) => a.member).length}명 · 실명 승인{" "}
        {accounts.filter((a) => a.boardName).length}명
      </p>
      <input
        className={field}
        type="search"
        aria-label="회원 검색"
        placeholder="이름 또는 이메일 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <label className="my-4 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className={check}
          checked={onlyMembers}
          onChange={(e) => setOnly(e.target.checked)}
        />
        등록된 팀원만 보기
      </label>
      {notice && (
        <p role="status" className="mb-3 text-teal-800">
          {notice}
        </p>
      )}
      <ul className="divide-y overflow-hidden rounded-xl border border-gray-200 bg-white">
        {visible.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              aria-expanded={selected === a.id}
              className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-gray-50"
              onClick={() => {
                select(selected === a.id ? "" : a.id);
                setNotice("");
              }}
            >
              <span className="min-w-0">
                <strong>
                  {a.member?.name ||
                    a.boardName ||
                    a.profileName ||
                    "이름 미설정"}
                </strong>
                <span className="block break-all text-sm text-gray-500">
                  {a.profileName} · {a.email}
                </span>
                <span className="text-sm text-teal-800">
                  {a.member
                    ? [
                        "팀원",
                        a.member.team_no ? a.member.team_no + "조" : "미배정",
                        a.member.leader && "조장",
                        a.member.manager && "운영진",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "미등록"}{" "}
                  ·{" "}
                  {a.boardName
                    ? "실명 승인 (" + a.boardName + ")"
                    : "실명 미승인"}
                </span>
              </span>
              <span className="shrink-0 rounded-lg bg-gray-100 px-3 py-2 text-sm">
                {selected === a.id ? "닫기" : "관리"}
              </span>
            </button>
            {selected === a.id && (
              <Editor
                account={a}
                close={(message) => {
                  select("");
                  setNotice(message ?? "");
                }}
              />
            )}
          </li>
        ))}
        {!visible.length && (
          <li className="p-6 text-center text-gray-500">
            검색 결과가 없습니다.
          </li>
        )}
      </ul>
    </div>
  );
}
