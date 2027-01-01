import type { Metadata } from "next";
import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/bodoni-moda/opsz-italic.css";
import "@fontsource-variable/figtree";
import "@fontsource/courier-prime/latin-400.css";
import "@fontsource/courier-prime/latin-700.css";
import "@fontsource/nothing-you-could-do/latin-400.css";
import "@fontsource/mea-culpa/latin-400.css";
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
