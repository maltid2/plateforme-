-- À coller une seule fois dans Supabase, après installation.sql : SQL Editor, New query, Run.
-- Cartes de fidélité : une cliente crée sa carte et la voit avec son lien personnel ; seule l'administratrice ajoute des tampons.

create table public.cartes (
  -- Secret : c'est le lien personnel de la cliente
  id uuid primary key default gen_random_uuid(),
  -- Visible sur la carte et dans le QR code ; il ne donne accès à rien sans le mot de passe admin
  numero text not null unique default '9419' || lpad((('x' || substr(md5(gen_random_uuid()::text), 1, 12))::bit(48)::bigint % 1000000000000)::text, 12, '0'),
  prenom text not null check (char_length(prenom) between 1 and 40),
  telephone text not null check (telephone ~ '^\+[0-9]{9,15}$'),
  modele text not null check (modele in ('bordeaux', 'rose')),
  tampons smallint not null default 0 check (tampons between 0 and 10),
  cadeaux integer not null default 0,
  dernier_tampon timestamptz,
  cree_le timestamptz not null default now()
);
alter table public.cartes enable row level security;
revoke all on public.cartes from anon, authenticated;
grant select, delete on public.cartes to authenticated;
grant update (tampons, cadeaux, dernier_tampon) on public.cartes to authenticated;

create policy "L'admin voit les cartes" on public.cartes for select to authenticated using ((select public.est_admin()));
create policy "L'admin tamponne" on public.cartes for update to authenticated using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "L'admin supprime une carte" on public.cartes for delete to authenticated using ((select public.est_admin()));

-- La cliente crée sa carte. Au plus 30 cartes par heure, pour bloquer les robots.
create function public.creer_carte(prenom text, telephone text, modele text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare nouvelle uuid;
begin
  if (select count(*) from public.cartes c where c.cree_le > now() - interval '1 hour') >= 30 then
    raise exception 'Trop de cartes créées en ce moment. Réessayez dans une heure.';
  end if;
  insert into public.cartes (prenom, telephone, modele)
  values (trim(creer_carte.prenom), creer_carte.telephone, creer_carte.modele) returning id into nouvelle;
  return nouvelle;
end $$;

-- La cliente voit sa carte, et seulement la sienne. Le téléphone n'est jamais renvoyé.
create function public.voir_carte(carte uuid) returns table (numero text, prenom text, modele text, tampons smallint, cadeaux integer)
language sql stable security definer set search_path = ''
as $$ select c.numero, c.prenom, c.modele, c.tampons, c.cadeaux from public.cartes c where c.id = carte $$;

-- Ces deux fonctions passent par les règles ci-dessus : elles échouent pour tout autre compte que l'admin.
create function public.tamponner(carte uuid, pas integer) returns void
language plpgsql set search_path = ''
as $$
begin
  if pas is null or pas not in (1, -1) then raise exception 'Valeur refusée.'; end if;
  update public.cartes set tampons = tampons + pas, dernier_tampon = case when pas = 1 then now() else dernier_tampon end
  where id = carte and tampons + pas between 0 and 10;
  if not found then raise exception 'Le tampon n’a pas été modifié : la carte est déjà à jour.'; end if;
end $$;

create function public.donner_cadeau(carte uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.cartes set tampons = 0, cadeaux = cadeaux + 1 where id = carte and tampons = 10;
  if not found then raise exception 'Il faut dix tampons pour donner le cadeau.'; end if;
end $$;

revoke execute on function public.creer_carte, public.voir_carte, public.tamponner, public.donner_cadeau from public, anon, authenticated;
grant execute on function public.creer_carte, public.voir_carte to anon, authenticated;
grant execute on function public.tamponner, public.donner_cadeau to authenticated;
