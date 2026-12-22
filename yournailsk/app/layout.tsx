import type { Metadata } from "next";
import "@fontsource/italiana/400.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import { FormesOngles } from "@/components/ongle";

export const metadata: Metadata = {
  title: {
    default: "Your_nailsk, pose d’ongles en résine à Villeneuve-Saint-Georges",
    template: "%s | Your_nailsk",
  },
  description:
    "Pose résine, French, nail art et pédicure à Villeneuve-Saint-Georges (94). Tarifs, photos et réservation en ligne, du lundi au samedi.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="dark antialiased" suppressHydrationWarning>
      <body className="min-h-dvh">
        {/* Avant l'affichage : ne rejoue pas l'ouverture des portes dans la même visite. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.getItem('portes'))document.documentElement.dataset.portes='vues'}catch(e){}" }} />
        <FormesOngles />
        {children}
      </body>
    </html>
  );
}
