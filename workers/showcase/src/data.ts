import type {
  CommentPage,
  GuestSession,
  ProjectDetail,
  ProjectInput,
  PublicComment,
  ReactionKind,
  ReactionSummary,
  ShowcaseSettings,
} from "../../../shared/showcase/protocol";
import { REACTIONS } from "../../../shared/showcase/protocol";
import { hash } from "../../../shared/showcase/crypto";
import { ShowcaseError } from "../../../shared/showcase/errors";
type Row = Record<string, string | number>;
function project(r: Row): ProjectDetail {
  return {
    id: String(r.id),
    slug: String(r.slug),
    boothNumber: Number(r.booth_number),
    title: String(r.title),
    authorName: String(r.author_name),
    summary: String(r.summary),
    description: String(r.description),
    appUrl: String(r.app_url),
    thumbnailKey: String(r.thumbnail_key),
    presentationKey: String(r.presentation_key),
    presentationUrl: String(r.presentation_url),
    isPublished: Boolean(r.is_published),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}
function comment(r: Row): PublicComment {
  return {
    id: String(r.id),
    projectId: String(r.project_id),
    nickname: String(r.nickname),
    body: String(r.body),
    createdAt: Number(r.created_at),
  };
}
const missing = () =>
  new ShowcaseError(404, "NOT_FOUND", "작품이나 댓글을 찾을 수 없습니다.");

export class ShowcaseData {
  constructor(private db: D1Database) {}
  async listProjects(admin = false): Promise<ProjectDetail[]> {
    const rows = await this.db
      .prepare(
        `SELECT * FROM showcase_projects ${admin ? "" : "WHERE is_published=1"} ORDER BY booth_number LIMIT 7`,
      )
      .all<Row>();
    return rows.results.map(project);
  }
  async getProject(slug: string, admin = false): Promise<ProjectDetail | null> {
    const row = await this.db
      .prepare(
        `SELECT * FROM showcase_projects WHERE slug=? ${admin ? "" : "AND is_published=1"}`,
      )
      .bind(slug)
      .first<Row>();
    return row ? project(row) : null;
  }
  async saveProject(
    id: string | null,
    input: ProjectInput,
  ): Promise<ProjectDetail> {
    const now = Date.now();
    const values = [
      input.slug,
      input.boothNumber,
      input.title,
      input.authorName,
      input.summary,
      input.description,
      input.appUrl,
      input.thumbnailKey,
      input.presentationKey,
      input.presentationUrl,
      Number(input.isPublished),
      now,
    ];
    let row: Row | null;
    try {
      row = id
        ? await this.db
            .prepare(
              "UPDATE showcase_projects SET slug=?, booth_number=?, title=?, author_name=?, summary=?, description=?, app_url=?, thumbnail_key=?, presentation_key=?, presentation_url=?, is_published=?, updated_at=? WHERE id=? RETURNING *",
            )
            .bind(...values, id)
            .first<Row>()
        : await this.db
            .prepare(
              "INSERT INTO showcase_projects(slug, booth_number, title, author_name, summary, description, app_url, thumbnail_key, presentation_key, presentation_url, is_published, updated_at, id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *",
            )
            .bind(...values, crypto.randomUUID(), now)
            .first<Row>();
    } catch (error) {
      if (String(error).includes("UNIQUE constraint"))
        throw new ShowcaseError(
          409,
          "CONFLICT",
          "이미 사용 중인 부스 번호 또는 작품 주소입니다.",
        );
      throw error;
    }
    if (!row) throw missing();
    return project(row);
  }
  private async published(slug: string): Promise<ProjectDetail> {
    const p = await this.getProject(slug);
    if (!p) throw missing();
    return p;
  }
  async listComments(slug: string, cursor?: string): Promise<CommentPage> {
    const p = await this.published(slug);
    const parts = cursor?.split(":");
    if (
      parts &&
      (parts.length !== 2 ||
        !/^\d{1,15}$/.test(parts[0]) ||
        !/^[a-f0-9-]{36}$/.test(parts[1]))
    )
      throw new ShowcaseError(
        400,
        "INVALID_CURSOR",
        "댓글 페이지 주소를 확인해 주세요.",
      );
    const rows = await this.db
      .prepare(
        `SELECT id, project_id, nickname, body, created_at FROM showcase_comments WHERE project_id=? AND is_hidden=0 ${parts ? "AND (created_at < ? OR (created_at = ? AND id < ?))" : ""} ORDER BY created_at DESC, id DESC LIMIT 21`,
      )
      .bind(
        p.id,
        ...(parts ? [Number(parts[0]), Number(parts[0]), parts[1]] : []),
      )
      .all<Row>();
    const items = rows.results.slice(0, 20).map(comment);
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        rows.results.length > 20 && last
          ? `${last.createdAt}:${last.id}`
          : null,
    };
  }
  async createComment(
    actor: GuestSession,
    slug: string,
    input: { clientRequestId: string; body: string },
  ): Promise<PublicComment> {
    const p = await this.published(slug);
    const payloadHash = await hash(JSON.stringify({ slug, body: input.body }));
    const row = await this.db
      .prepare(
        "INSERT INTO showcase_comments(id, project_id, visitor_id, nickname, body, client_request_id, payload_hash, created_at) SELECT ?, id, ?, ?, ?, ?, ?, ? FROM showcase_projects WHERE id=? AND is_published=1 ON CONFLICT(visitor_id, client_request_id) DO NOTHING RETURNING *",
      )
      .bind(
        crypto.randomUUID(),
        actor.visitorId,
        actor.nickname,
        input.body,
        input.clientRequestId,
        payloadHash,
        Date.now(),
        p.id,
      )
      .first<Row>();
    if (row) return comment(row);
    const previous = await this.db
      .prepare(
        "SELECT * FROM showcase_comments WHERE visitor_id=? AND client_request_id=?",
      )
      .bind(actor.visitorId, input.clientRequestId)
      .first<Row>();
    if (!previous) throw missing();
    if (previous.payload_hash !== payloadHash)
      throw new ShowcaseError(
        409,
        "CONFLICT",
        "같은 요청 번호로 다른 댓글을 보낼 수 없습니다.",
      );
    return comment(previous);
  }
  async getReactions(
    slug: string,
    visitorId?: string,
  ): Promise<ReactionSummary> {
    const p = await this.published(slug);
    const rows = await this.db
      .prepare(
        "SELECT kind, COUNT(*) AS count, MAX(CASE WHEN visitor_id=? THEN 1 ELSE 0 END) AS selected FROM showcase_reactions WHERE project_id=? GROUP BY kind",
      )
      .bind(visitorId ?? "", p.id)
      .all<{ kind: ReactionKind; count: number; selected: number }>();
    const result: ReactionSummary = {
      counts: { applause: 0, heart: 0, idea: 0, rocket: 0 },
      selected: [],
    };
    for (const row of rows.results) {
      result.counts[row.kind] = row.count;
      if (row.selected) result.selected.push(row.kind);
    }
    return result;
  }
  async setReaction(
    actor: GuestSession,
    slug: string,
    kind: ReactionKind,
    active: boolean,
  ): Promise<ReactionSummary> {
    if (!(kind in REACTIONS))
      throw new ShowcaseError(
        400,
        "INVALID_INPUT",
        "지원하지 않는 반응입니다.",
      );
    const p = await this.published(slug);
    if (active)
      await this.db
        .prepare(
          "INSERT INTO showcase_reactions(project_id, visitor_id, kind, created_at) SELECT id, ?, ?, ? FROM showcase_projects WHERE id=? AND is_published=1 ON CONFLICT DO NOTHING",
        )
        .bind(actor.visitorId, kind, Date.now(), p.id)
        .run();
    else
      await this.db
        .prepare(
          "DELETE FROM showcase_reactions WHERE project_id=? AND visitor_id=? AND kind=?",
        )
        .bind(p.id, actor.visitorId, kind)
        .run();
    return this.getReactions(slug, actor.visitorId);
  }
  async listAdminComments(cursor?: string): Promise<CommentPage> {
    const parts = cursor?.split(":");
    if (
      parts &&
      (parts.length !== 2 ||
        !/^\d{1,15}$/.test(parts[0]) ||
        !/^[a-f0-9-]{36}$/.test(parts[1]))
    )
      throw new ShowcaseError(
        400,
        "INVALID_CURSOR",
        "댓글 페이지 주소를 확인해 주세요.",
      );
    const result = await this.db
      .prepare(
        `SELECT id, project_id, nickname, body, created_at, is_hidden FROM showcase_comments ${parts ? "WHERE created_at < ? OR (created_at = ? AND id < ?)" : ""} ORDER BY created_at DESC, id DESC LIMIT 101`,
      )
      .bind(...(parts ? [Number(parts[0]), Number(parts[0]), parts[1]] : []))
      .all<Row>();
    const items = result.results.slice(0, 100).map((row) => ({
      ...comment(row),
      isHidden: Boolean(row.is_hidden),
    }));
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        result.results.length > 100 && last
          ? `${last.createdAt}:${last.id}`
          : null,
    };
  }
  async moderateComment(id: string, hidden: boolean): Promise<void> {
    const row = await this.db
      .prepare(
        "UPDATE showcase_comments SET is_hidden=? WHERE id=? RETURNING id",
      )
      .bind(Number(hidden), id)
      .first();
    if (!row) throw missing();
  }
  async settings(): Promise<ShowcaseSettings> {
    const row = await this.db
      .prepare(
        "SELECT event_id, realtime_enabled FROM showcase_settings WHERE id=1",
      )
      .first<{ event_id: string; realtime_enabled: number }>();
    if (!row) throw new Error("Showcase database is not initialized");
    return {
      eventId: row.event_id,
      realtimeEnabled: Boolean(row.realtime_enabled),
    };
  }
  async setEnabled(enabled: boolean): Promise<ShowcaseSettings> {
    await this.db
      .prepare(
        "UPDATE showcase_settings SET realtime_enabled=?, updated_at=? WHERE id=1",
      )
      .bind(Number(enabled), Date.now())
      .run();
    return this.settings();
  }
}
