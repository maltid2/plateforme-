import Image from "next/image";

const LETTRES = [..."MESINFOS"];

/** Badge plastique à clip métallique : la cliente écrit ses informations sur la carte. */
export function Badge({ photo, alt, cadrage, nom, children }: { photo: string; alt: string; cadrage?: string; nom: string; children: React.ReactNode }) {
  return (
    <div className="badge">
      <svg aria-hidden viewBox="0 0 50 145" className="badge-clip">
        <defs>
          <linearGradient id="metal" x1="0" x2="1"><stop stopColor="#8f8b93" /><stop offset=".25" stopColor="#f6f4f7" /><stop offset=".55" stopColor="#b3afb7" /><stop offset=".8" stopColor="#fbfafc" /><stop offset="1" stopColor="#85818a" /></linearGradient>
        </defs>
        <path d="M14,70 H36 V132 Q25,142 14,132 Z" fill="#fff" fillOpacity=".72" stroke="#c9c5ce" />
        <rect x="8" y="2" width="34" height="62" rx="5" fill="url(#metal)" stroke="#77737c" />
        <path d="M12,48 H38 M12,53 H38 M12,58 H38" stroke="#77737c" opacity=".6" />
        <circle cx="25" cy="80" r="10" fill="url(#metal)" stroke="#77737c" /><circle cx="25" cy="80" r="4" fill="#77737c" />
      </svg>
      <svg aria-hidden viewBox="0 0 120 110" className="badge-decor -top-14 right-2 -z-1 w-32">
        {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M60,58 C34,44 38,8 60,6 C82,8 86,44 60,58 Z" transform={`rotate(${a} 60 58)`} fill="#ef9dbb" stroke="#d76b93" />)}
        <circle cx="60" cy="58" r="8" fill="#f4d06f" />
      </svg>
      <div className="perles absolute -top-4 left-3" aria-hidden>{LETTRES.slice(0, 3).map((l, i) => <span key={i}>{l}</span>)}</div>
      <div className="perles absolute -top-3 right-3" aria-hidden>{LETTRES.slice(3).map((l, i) => <span key={i}>{l}</span>)}</div>
      <div className="badge-carte">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-heading text-3xl">Your_nailsk</p>
            <p className="mt-1 font-(family-name:--font-ticket) text-sm leading-tight uppercase">La titulaire de cette carte<br />mérite de beaux ongles.</p>
          </div>
          <div className="relative h-24 w-20 shrink-0 rotate-3 border-4 border-white shadow-md"><Image src={photo} alt={alt} fill sizes="160px" className="object-cover" style={{ objectPosition: cadrage }} /></div>
        </div>
        <div className="mt-4 flex flex-col gap-2.5">{children}</div>
        <div className="mt-5 flex items-end justify-between gap-4 font-(family-name:--font-ticket) text-sm uppercase">
          <p>Prestation : {nom}</p>
          <div aria-hidden className="code-barres h-9! w-28 shrink-0" />
        </div>
      </div>
      <svg aria-hidden viewBox="0 0 40 40" className="badge-decor -left-3 bottom-10 w-10"><path d="M20,2 L25.5,14 38,15.500 28.500,24 31,37 20,30.500 9,37 11.500,24 2,15.500 14.500,14 Z" fill="#e2b04a" stroke="#a8741d" /></svg>
      <svg aria-hidden viewBox="0 0 40 40" className="badge-decor -right-3 bottom-24 w-9"><path d="M20,36 C-4,20 4,4 14,5 C18,5 20,9 20,11 C20,9 22,5 26,5 C36,4 44,20 20,36 Z" fill="#e0377e" stroke="#951745" /><path d="M11,10 C7,12 7,17 9,20" fill="none" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" opacity=".8" /></svg>
    </div>
  );
}
