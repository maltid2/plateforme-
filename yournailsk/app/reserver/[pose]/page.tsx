import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Entete } from "@/components/entete";
import { Pied } from "@/components/pied";
import { Reservation } from "@/components/reservation";
import { duree, euros, lienCalendly, poses } from "@/lib/site";

type Props = { params: Promise<{ pose: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => poses.map((p) => ({ pose: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pose: slug } = await params;
  const pose = poses.find((p) => p.slug === slug);
  return { title: pose && `Réserver : ${pose.nom}`, description: pose?.description };
}

export default async function Page({ params }: Props) {
  const { pose: slug } = await params;
  const pose = poses.find((p) => p.slug === slug);
  if (!pose) notFound();

  return (
    <>
      <Entete />
      <main className="mx-auto grid max-w-7xl gap-8 px-5 pt-2 pb-24 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14 md:px-8">
        <div className="flex gap-5 md:sticky md:top-6 md:block md:self-start">
          <div className="relative aspect-[3/4] w-28 shrink-0 overflow-hidden md:max-h-[58vh] md:w-full">
            <Image src={pose.photo} alt={pose.alt} fill priority sizes="(min-width: 768px) 40vw, 112px" className="object-cover" style={{ objectPosition: pose.cadrage }} />
          </div>
          <div className="md:mt-5">
            <h1 className="text-3xl leading-tight md:text-5xl">{pose.nom}</h1>
            <p className="mt-2 text-lg text-primary">
              {pose.prix === null ? "Prix selon le modèle" : euros(pose.prix)}, {duree(pose.minutes)}
            </p>
            <p className="mt-3 hidden max-w-md leading-relaxed text-muted-foreground md:block">{pose.description}</p>
            <Link href="/#prestations" className="mt-3 inline-block py-2 underline decoration-accent underline-offset-4 hover:text-primary">
              Changer de pose
            </Link>
          </div>
        </div>
        <div>
          <p className="mb-8 leading-relaxed text-muted-foreground md:hidden">{pose.description}</p>
          <Reservation pose={pose} calendly={lienCalendly(pose.slug)} />
        </div>
      </main>
      <Pied />
    </>
  );
}
