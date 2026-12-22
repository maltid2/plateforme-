# Site Your_nailsk

Site vitrine statique (Next.js, Tailwind, shadcn/ui) avec réservation Calendly et acompte PayPal.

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

## Animations

- `components/roulette.tsx` : roulette d'ouverture à chaque chargement, pose au hasard, un appui la passe.
- `components/vitrine.tsx` : photo ou vidéo en fond, portant 3D et fiche de chaque pose.
- `components/niveaux.tsx` : zoom au défilement, du French au full déco.
- `components/tirage.tsx` : machine à tirage.

Elles sont coupées si le téléphone est réglé sur « réduire les animations ».

## Parcours

Taille et options, formulaire, créneau Calendly, puis redirection vers PayPal (5 €).
Le créneau est enregistré **avant** le paiement : vérifier que l'acompte est bien arrivé et annuler à la main si ce n'est pas le cas.

Le site n'enregistre aucune donnée : le formulaire est transmis à Calendly.
