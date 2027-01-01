# Site Your_nailsk

Site vitrine statique (Next.js, Tailwind, shadcn/ui) avec réservation Calendly, acompte PayPal et page admin pour les photos.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # génère le dossier out/, à héberger tel quel
```

## Activer la réservation

Tout se règle dans `lib/site.ts`.

1. **Calendly** : créer un type d'événement par prestation, avec sa durée (40 min à 4 h), puis coller chaque lien dans `calendly`.
2. **Questions du formulaire Calendly**, à créer dans cet ordre exact sur chaque type d'événement, car le site les préremplit :
   1. Téléphone (obligatoire)
   2. Votre pseudo Insta (facultatif)
   3. Prestation et options (texte)
3. **PayPal** : renseigner `paypalMe` avec l'identifiant PayPal.Me.
4. **Adresse exacte** : l'ajouter dans la confirmation Calendly, pas sur le site.

Tant que le lien Calendly d'une pose ou l'identifiant PayPal manque, le bouton de réservation renvoie vers l'agenda Acuity actuel.

## Activer la page admin

La page `/admin/` permet de changer l'image de chaque pose et de remplir la galerie « Dernières créations ». Elle utilise Supabase pour le mot de passe et les fichiers. Sans ces réglages, le site garde ses photos d'origine.

1. Créer un projet sur supabase.com, dans une région européenne.
2. **SQL Editor** : coller tout `supabase/installation.sql`, puis Run. L'e-mail du compte admin y figure ; il doit être le même que `site.email` dans `lib/site.ts`.
   Faire ensuite la même chose avec `supabase/cartes.sql`, pour les cartes de fidélité.
3. **Authentication, Sign In / Providers** : désactiver les inscriptions (« Allow new users to sign up »), et régler la longueur minimale du mot de passe à 12.
4. **Authentication, Users, Add user** : créer le compte avec cet e-mail et un mot de passe unique, en cochant « Auto Confirm User ».
5. **Authentication, URL Configuration** : mettre l'adresse du site dans « Site URL » et `https://ADRESSE-DU-SITE/admin/` dans « Redirect URLs », pour le lien « Mot de passe oublié ».
6. Chez l'hébergeur, ajouter les deux variables, puis republier le site :
   - `NEXT_PUBLIC_SUPABASE_URL` : l'adresse du projet
   - `NEXT_PUBLIC_SUPABASE_KEY` : la clé **publishable** (ou anon). Ne jamais mettre la clé secrète (`service_role`) ici.

Les règles d'accès sont dans la base : la clé publique permet seulement de voir les photos, de créer une carte de fidélité et de voir celle dont on a le lien. Toute modification demande la session de l'administratrice.
Les photos sont réduites à 1600 px et leurs informations cachées (lieu, appareil) retirées avant l'envoi. **Les vidéos sont envoyées telles quelles** : leurs informations de lieu peuvent y rester.

## Cartes de fidélité

La cliente crée sa carte sur `/carte/` (prénom, téléphone, modèle) et la retrouve avec son lien personnel, sans mot de passe. Son QR code ouvre sa fiche dans la page admin, où seule l'administratrice ajoute un tampon. À dix tampons, « Cadeau donné » remet la carte à zéro.

- Le texte du cadeau se change dans `lib/site.ts` (`cadeau`).
- Le bouton « Créer ma carte » n'apparaît que si Supabase est branché.
- Le site garde donc des prénoms et des numéros de téléphone : l'indiquer dans les mentions légales, et supprimer une carte sur demande (bouton dans sa fiche).

## Composants

- `components/accueil.tsx`, `entete.tsx` et `infos.tsx` : la photo d'accueil, le menu et les encadrés d'infos pratiques.
- `components/collection.tsx` : les poses, présentées comme des publications Instagram sur fond léopard. Le bouton lecture apparaît sur celles qui ont une vidéo.
- `components/machine.tsx`, `scene.ts` et `faux-ongles.ts` : la machine à sous en 3D, un rouleau par doigt. Les ongles de chaque pose sont dessinés dans `faux-ongles.ts`.
- `components/admin.tsx`, `lib/preparer.ts` et `lib/medias.ts` : la page admin, la préparation des fichiers et leur lecture par le site.
- `components/cartes.tsx`, `ma-carte.tsx` et `fidelite.tsx` : les cartes sur l'accueil, celle de la cliente, et les tampons dans la page admin.
- `components/galerie.tsx` et `visuel.tsx` : la galerie, masquée tant qu'elle est vide.
- `components/fin.tsx` : la dernière image, sur fond rose, avec le merci (`public/photos/fin.webp`).
- `components/atelier.tsx` et `ongle.tsx` : la réservation (ongle à créer, formulaire, créneau, ticket d'acompte).

Les couleurs (blanc, framboise, léopard, chrome) se changent en haut de `app/globals.css`. Les animations sont coupées si l'appareil est réglé sur « réduire les animations ».

## Parcours

Ongle à créer (taille et options), formulaire, créneau Calendly, puis redirection vers PayPal (5 €).
Le créneau est enregistré **avant** le paiement : vérifier que l'acompte est bien arrivé et annuler à la main si ce n'est pas le cas.

Le site n'enregistre aucune donnée des clientes : le formulaire est transmis à Calendly.

## Entrée du site

Page blanche, la femme apparaît, puis le nom en fourrure (`public/your.webp` et `nailsk.webp`) sort de derrière elle en devenant net. L'effet dure 2 secondes et ne se joue pas si l'appareil réduit les animations.

`public/photos/allongee.webp` (la femme de l'accueil) et `public/photos/fin.webp` ne sont pas versionnés : le dépôt est public et leur accord n'est pas confirmé. Il faut les ajouter à la main avant la mise en ligne.
La photo d'accueil a été détourée et agrandie avec Real-ESRGAN à partir de l'original de 1080 px.
