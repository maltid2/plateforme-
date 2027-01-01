import type { Metadata } from "next";
import { MaCarte } from "@/components/ma-carte";

export const metadata: Metadata = {
  title: "Ma carte de fidélité",
  robots: { index: false, follow: false },
  // Le lien de la carte est personnel : il ne part vers aucun autre site.
  referrer: "no-referrer",
  appleWebApp: { capable: true, title: "Ma carte", statusBarStyle: "default" },
};

export default function Page() {
  return <MaCarte />;
}
