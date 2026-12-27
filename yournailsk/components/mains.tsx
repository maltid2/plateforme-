import Image from "next/image";
import Link from "next/link";
import { poses } from "@/lib/site";

const MAINS = [
  { slug: "deco-2", l: 602, h: 1000 },
  { slug: "full-deco", l: 754, h: 1000 },
  { slug: "duo", l: 460, h: 618 },
  { slug: "deco-1", l: 948, h: 1000 },
  { slug: "french", l: 814, h: 916 },
  { slug: "pedicure", l: 708, h: 1000 },
];

/** Grand titre derrière lequel montent les mains, puis elles glissent de côté. */
export function Mains() {
  return (
    <section aria-labelledby="titre-mains" className="mains nuit">
      <h2 id="titre-mains" className="px-5 text-center text-[clamp(3.8rem,17vw,5rem)] lg:text-[clamp(5rem,10vw,11rem)]">À vous <em className="accent">de choisir.</em></h2>
      <div className="mains-vue" tabIndex={0} role="region" aria-label="Modèles à faire défiler">
        <ul className="mains-file">
          {MAINS.map((m) => (
            <li key={m.slug}>
              <Link href={`/reserver/${m.slug}/`} className="group block text-center">
                <Image src={`/mains/${m.slug}.webp`} alt="" width={m.l} height={m.h} className="mx-auto h-[38svh] w-auto max-w-none object-contain transition-transform duration-500 group-hover:-translate-y-3 lg:h-[52svh]" />
                <span className="mt-4 block font-heading text-2xl group-hover:underline">{poses.find((p) => p.slug === m.slug)!.nom}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
