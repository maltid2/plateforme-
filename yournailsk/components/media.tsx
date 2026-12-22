"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { Pose } from "@/lib/site";

/** Photo ou vidéo d'une pose, en fond. La vidéo se lance sans le son. */
export function Media({ pose, sizes, className = "" }: { pose: Pose; sizes: string; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.pause();
  }, []);

  if (pose.video)
    return (
      <video ref={video} src={pose.video} poster={pose.photo} autoPlay muted loop playsInline className={`absolute inset-0 size-full object-cover ${className}`} style={{ objectPosition: pose.cadrage }} />
    );
  return <Image src={pose.photo} alt="" fill draggable={false} loading="eager" sizes={sizes} className={`object-cover ${className}`} style={{ objectPosition: pose.cadrage }} />;
}
