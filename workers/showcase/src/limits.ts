export const LIMITS = {
  session: 120,
  ticket: 6,
  "ticket-ip": 300,
  comment: 3,
  reaction: 30,
  guide: 6,
  "guide-ip": 60,
} as const;
export type LimitScope = keyof typeof LIMITS;
export async function consumeLimit(
  db: D1Database,
  scope: LimitScope,
  subject: string,
  now = Date.now(),
): Promise<{ allowed: boolean; retryAfter: number }> {
  const start = Math.floor(now / 60000) * 60000;
  const row = await db
    .prepare(
      "INSERT INTO showcase_rate_limits(scope, subject_hash, window_start, count, expires_at) VALUES (?, ?, ?, 1, ?) ON CONFLICT(scope, subject_hash, window_start) DO UPDATE SET count=count+1 RETURNING count",
    )
    .bind(scope, subject, start, start + 172800000)
    .first<{ count: number }>();
  if (!row) throw new Error("Rate limit store unavailable");
  return {
    allowed: row.count <= LIMITS[scope],
    retryAfter: Math.max(1, Math.ceil((start + 60000 - now) / 1000)),
  };
}
