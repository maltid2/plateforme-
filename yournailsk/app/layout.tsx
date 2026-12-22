import type { Metadata } from "next";
import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/bodoni-moda/opsz-italic.css";
import "@fontsource/pinyon-script";
import "@fontsource-variable/figtree";
import "./globals.css";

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
    <html lang="fr" className="antialiased">
      <body className="min-h-dvh">
        {children}
      </body>
    </html>
  );
}
