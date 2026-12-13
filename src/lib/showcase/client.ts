export class ShowcaseApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function showcaseRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(
    () =>
      controller.abort(
        new Error("응답이 지연되고 있습니다. 다시 시도해 주세요."),
      ),
    options.timeoutMs ?? 15000,
  );
  try {
    const response = await fetch(path, {
      method: options.method ?? "GET",
      headers: { "Content-Type": "application/json" },
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
      signal: controller.signal,
      cache: "no-store",
    });
    const value = await response.json();
    if (!response.ok)
      throw new ShowcaseApiError(
        value.error ?? "잠시 후 다시 시도해 주세요.",
        value.code ?? "UNAVAILABLE",
        response.status,
      );
    return value as T;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}
