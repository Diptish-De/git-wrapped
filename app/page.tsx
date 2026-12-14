import { Landing } from "@/components/landing/Landing";
import { isDemoMode } from "@/lib/wrap";

export default function Home() {
  return <Landing demo={isDemoMode()} />;
}
