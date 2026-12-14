import { siteImage } from "@/lib/share-image";
import { YEAR } from "@/lib/year";

export const alt = `git wrapped ${YEAR}: your year on GitHub, rebuilt from your own commits`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return siteImage(YEAR);
}
