import type { NextRequest } from "next/server";
import { WrapError } from "@/lib/github";
import type { WrapErrorBody } from "@/lib/types";
import { getWrap } from "@/lib/wrap";

export async function GET(request: NextRequest) {
  const login = request.nextUrl.searchParams.get("login") ?? "";
  try {
    const wrap = await getWrap(login);
    return Response.json(wrap, {
      headers: {
        // Let the CDN absorb repeat views of the same year too.
        "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    const e =
      err instanceof WrapError
        ? err
        : new WrapError("upstream", "Something went wrong on our side. Try again in a moment.", 500);
    const body: WrapErrorBody = { error: { code: e.code, message: e.message, retryAfter: e.retryAfter } };
    return Response.json(body, {
      status: e.status,
      headers: {
        "Cache-Control": "no-store",
        ...(e.retryAfter ? { "Retry-After": String(e.retryAfter) } : {}),
      },
    });
  }
}
