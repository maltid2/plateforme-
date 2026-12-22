import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Atelier } from "@/components/atelier";
import { lienCalendly, poses } from "@/lib/site";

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
  return <Atelier pose={pose} calendly={lienCalendly(pose.slug)} />;
}
