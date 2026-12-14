import type { NextRequest } from "next/server";
import { CDN_CACHE, errorResponse } from "@/lib/http";
import { storyImage } from "@/lib/share-image";
import { getWrap } from "@/lib/wrap";

/** The 1080×1920 share card as a PNG download. */
export async function GET(request: NextRequest) {
  const login = request.nextUrl.searchParams.get("login") ?? "";
  try {
    const wrap = await getWrap(login);
    const file = `git-wrapped-${wrap.year}-${wrap.user.login}.png`;
    return await storyImage(wrap, {
      headers: {
        "Cache-Control": CDN_CACHE,
        "Content-Disposition": `attachment; filename="${file}"`,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
