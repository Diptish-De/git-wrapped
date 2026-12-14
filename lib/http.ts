import { WrapError } from "./github";
import type { WrapErrorBody } from "./types";

/** Let the CDN absorb repeat views of the same year. */
export const CDN_CACHE = "public, max-age=0, s-maxage=3600, stale-while-revalidate=600";

/** A WrapError (or anything else) as a JSON error response the client knows how to read. */
export function errorResponse(err: unknown): Response {
  const e =
    err instanceof WrapError
      ? err
      : new WrapError("upstream", "Something went wrong on our side. Try again in a moment.", 500);
  if (!(err instanceof WrapError)) console.error(err);
  const body: WrapErrorBody = { error: { code: e.code, message: e.message, retryAfter: e.retryAfter } };
  return Response.json(body, {
    status: e.status,
    headers: {
      "Cache-Control": "no-store",
      ...(e.retryAfter ? { "Retry-After": String(e.retryAfter) } : {}),
    },
  });
}
