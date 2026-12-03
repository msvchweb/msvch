"use client";

import { useEffect, useState } from "react";

type Routing = "legacy" | "pilot" | "pc";
type DeviceStatus = {
  registered: boolean; online: boolean; lastSeen: string | null; canRegister: boolean;
  routing: Routing; pilotVideoId: string | null;
};

export function WorkerPanel() {
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch("/api/shorts/worker", { cache: "no-store" });
        if (response.ok && active) setStatus(await response.json());
      } catch {
        // The main page handles general connectivity errors.
      }
    }
    void refresh();
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  async function update(action: "issue" | "revoke" | "routing", mode?: Routing) {
    if (action === "revoke" && !window.confirm("교회 PC 연결을 해제할까요?")) return;
    if (action === "routing" && mode === "pc" &&
      !window.confirm("앞으로 들어오는 제작 요청을 교회 PC에서 처리할까요?")) return;
    const videoId = mode === "pilot"
      ? window.prompt("시험 제작에 쓸 설교 영상 ID를 입력하세요.", status?.pilotVideoId ?? "mm4mx1i4HzM")?.trim()
      : undefined;
    if (mode === "pilot" && !videoId) return;
    setError("");
    try {
      const response = await fetch("/api/shorts/worker", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, mode, videoId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "기기 설정을 변경하지 못했습니다.");
      setCode(result.code ?? "");
      if (action === "revoke") setStatus((old) => old && { ...old, registered: false, online: false });
      if (action === "routing" && mode)
        setStatus((old) => old && { ...old, routing: mode, pilotVideoId: videoId ?? null });
    } catch (e) {
      setError(e instanceof Error ? e.message : "기기 설정을 변경하지 못했습니다.");
    }
  }
  if (!status) return null;
  return (
    <section className="mb-4 rounded-lg border border-gray-200 p-4 text-sm" aria-label="교회 PC">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">교회 PC</span>
        <span>{status.online ? "연결됨" : status.registered ? "연결 대기" : "등록 필요"}</span>
        {status.canRegister && <button onClick={() => void update("issue")} className="rounded border px-3 py-1">등록 코드 발급</button>}
        {status.canRegister && status.registered &&
          <button onClick={() => void update("revoke")} className="rounded border px-3 py-1">연결 해제</button>}
        {status.canRegister && <label className="flex items-center gap-2">
          새 제작 경로
          <select className="rounded border px-2 py-1" value={status.routing}
            onChange={(event) => void update("routing", event.target.value as Routing)}>
            <option value="legacy">기존 GitHub</option>
            <option value="pilot" disabled={!status.registered}>설교 1건 시험</option>
            <option value="pc" disabled={!status.registered}>교회 PC</option>
          </select>
        </label>}
      </div>
      {status.routing === "pilot" && <p className="mt-2">시험 대상 {status.pilotVideoId} · 수동 제작에만 적용</p>}
      {code && <p className="mt-2">설치 화면에 등록 코드 <strong>{code}</strong>를 입력하세요. 10분 동안 유효합니다.</p>}
      {error && <p role="alert" className="mt-2 text-red-600">{error}</p>}
    </section>
  );
}
