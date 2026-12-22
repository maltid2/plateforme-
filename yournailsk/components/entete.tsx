import Link from "next/link";
import { Logo } from "@/components/logo";

export function Entete({ surPhoto = false }: { surPhoto?: boolean }) {
  return (
    <header className={`${surPhoto ? "absolute inset-x-0 top-0 z-10" : ""} mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 md:px-8`}>
      <Link href="/" aria-label="Your_nailsk, accueil"><Logo className="w-28 md:w-36" /></Link>
      <nav aria-label="Navigation principale" className="flex items-center gap-5 md:gap-8">
        <Link href="/#avant-de-venir" className="hidden py-2 hover:underline sm:block">Avant de venir</Link>
        <Link href="/#contact" className="hidden py-2 hover:underline sm:block">Contact</Link>
        <Link href="/#prestations" className="py-2 underline decoration-2 underline-offset-4">Tarifs</Link>
      </nav>
    </header>
  );
}
