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

## Composants

- `components/accueil.tsx` : l'entrée par l'arche, puis le nom en néon entouré de quatre mains.
- `components/collection.tsx` : toutes les poses sur un ruban qui avance de côté avec le défilement.
- `components/machine.tsx`, `scene.ts` et `faux-ongles.ts` : la machine à sous en 3D, un rouleau par doigt. Les ongles de chaque pose sont dessinés dans `faux-ongles.ts`.
- `components/mains.tsx` : les mains détourées qui flottent (`public/mains/`).
- `components/atelier.tsx` et `ongle.tsx` : la réservation (ongle à créer, formulaire, créneau, ticket d'acompte).

Les couleurs (noir, blanc, doré) se changent en haut de `app/globals.css`. Les animations sont coupées si l'appareil est réglé sur « réduire les animations ».

## Parcours

Ongle à créer (taille et options), formulaire, créneau Calendly, puis redirection vers PayPal (5 €).
Le créneau est enregistré **avant** le paiement : vérifier que l'acompte est bien arrivé et annuler à la main si ce n'est pas le cas.

Le site n'enregistre aucune donnée : le formulaire est transmis à Calendly.

## Entrée du site

L'entrée joue seule : une lumière allume l'enseigne lettre par lettre, la porte s'ouvre et on la traverse (4,3 s, bouton « Passer »).
Ensuite, le défilement pilote la scène : le nom, puis les quatre mains, puis une pose cadrée avec son bouton de réservation.
L'entrée passe une fois par visite, et jamais si la visiteuse a réduit les animations.

Le décor est dans `public/ouverture/`, les mains dans `public/mains/`.
