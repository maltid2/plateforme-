import Link from "next/link";

export function Entete() {
  return (
    <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 md:px-8">
      <Link href="/" className="font-heading text-2xl">
        Your_nailsk
      </Link>
      <nav aria-label="Navigation principale" className="flex items-center gap-5 md:gap-8">
        <Link href="/#avant-de-venir" className="hidden py-2 hover:text-primary sm:block">
          Avant de venir
        </Link>
        <Link href="/#contact" className="hidden py-2 hover:text-primary sm:block">
          Contact
        </Link>
        <Link href="/#prestations" className="py-2 underline decoration-accent underline-offset-4 hover:text-primary">
          Prestations et tarifs
        </Link>
      </nav>
    </header>
  );
}
