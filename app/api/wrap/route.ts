import type { NextRequest } from "next/server";
import { CDN_CACHE, errorResponse } from "@/lib/http";
import { getWrap } from "@/lib/wrap";

export async function GET(request: NextRequest) {
  const login = request.nextUrl.searchParams.get("login") ?? "";
  try {
    const wrap = await getWrap(login);
    return Response.json(wrap, { headers: { "Cache-Control": CDN_CACHE } });
  } catch (err) {
    return errorResponse(err);
  }
}
