/** Prépare un fichier choisi sur le téléphone avant son envoi. */
export type Pret = { type: "photo" | "video"; fichier: Blob; extension: "jpg" | "mp4" | "mov"; affiche?: Blob; avis?: string };

const COTE = 1600;
const MO = 1024 * 1024;

/** Redessine l'image : plus légère, et sans les informations cachées de la photo (lieu, appareil). */
function dessiner(source: CanvasImageSource, l: number, h: number) {
  const r = Math.min(1, COTE / Math.max(l, h));
  const c = document.createElement("canvas");
  c.width = Math.round(l * r);
  c.height = Math.round(h * r);
  c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error("Cette image n’a pas pu être préparée."))), "image/jpeg", 0.85));
}

async function photo(f: File): Promise<Pret> {
  const image = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Ce format de photo n’est pas lisible ici. Essayez depuis l’iPhone, ou envoyez une photo JPEG ou PNG.");
  });
  const fichier = await dessiner(image, image.width, image.height);
  image.close();
  return { type: "photo", fichier, extension: "jpg" };
}

function attendre(v: HTMLVideoElement, evenement: string) {
  return new Promise<void>((ok, non) => {
    const limite = setTimeout(() => non(new Error("Cette vidéo met trop de temps à s’ouvrir.")), 20000);
    v.addEventListener(evenement, () => { clearTimeout(limite); ok(); }, { once: true });
    v.addEventListener("error", () => { clearTimeout(limite); non(new Error("Cette vidéo n’est pas lisible ici. Envoyez une vidéo MP4.")); }, { once: true });
  });
}

/** Le format « haute efficacité » de l'iPhone ne se lit pas sur tous les téléphones. */
async function hevc(f: File) {
  const morceaux = await Promise.all([f.slice(0, 2 * MO), f.slice(Math.max(0, f.size - 2 * MO))].map((m) => m.arrayBuffer()));
  return morceaux.some((m) => /hvc1|hev1/.test(new TextDecoder("latin1").decode(m)));
}

async function video(f: File): Promise<Pret> {
  if (f.size > 50 * MO) throw new Error("Cette vidéo dépasse 50 Mo. Raccourcissez-la, puis réessayez.");
  const v = document.createElement("video");
  const url = URL.createObjectURL(f);
  try {
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await attendre(v, "loadeddata");
    const cherche = attendre(v, "seeked");
    v.currentTime = Math.min(0.5, v.duration / 2 || 0.1);
    await cherche;
    const affiche = await dessiner(v, v.videoWidth, v.videoHeight);
    const avis = (await hevc(f)) ? "Vidéo ajoutée, mais son format risque de ne pas se lire sur certains téléphones. Sur l’iPhone : Réglages, Appareil photo, Formats, « Le plus compatible »." : undefined;
    return { type: "video", fichier: f, extension: f.type === "video/quicktime" ? "mov" : "mp4", affiche, avis };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const preparer = (f: File) => {
  if (f.type === "video/mp4" || f.type === "video/quicktime") return video(f);
  if (f.type.startsWith("video/")) return Promise.reject(new Error("Envoyez une vidéo MP4 ou une vidéo filmée avec l’iPhone."));
  return photo(f);
};
