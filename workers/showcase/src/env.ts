export interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace;
  SHOWCASE_SERVICE_SECRET: string;
  SHOWCASE_TICKET_SECRET: string;
  ALLOWED_ORIGINS: string;
}
