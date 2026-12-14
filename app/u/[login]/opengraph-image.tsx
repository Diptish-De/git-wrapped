import { previewImage, siteImage } from "@/lib/share-image";
import { getWrap } from "@/lib/wrap";
import { YEAR } from "@/lib/year";

export const alt = `A git wrapped ${YEAR} card: contributions, longest streak, top language and coder personality`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ login: string }> }) {
  const { login } = await params;
  try {
    return await previewImage(await getWrap(decodeURIComponent(login)));
  } catch {
    // Unknown user, rate limit or GitHub down: the link still gets a decent preview.
    return siteImage(YEAR);
  }
}
