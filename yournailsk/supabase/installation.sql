-- À coller une seule fois dans Supabase : SQL Editor, New query, Run.
-- Tout le monde peut voir les photos ; seule l'administratrice peut les changer.

create or replace function public.est_admin() returns boolean
language sql stable set search_path = ''
as $$ select coalesce(auth.jwt() ->> 'email', '') = 'your_nailsk@gmail.com' $$; -- l'e-mail du compte admin

create table public.medias (
  id uuid primary key default gen_random_uuid(),
  -- Une pose du site, ou la galerie
  place text not null check (place in ('simple', 'french', 'deco-1', 'deco-2', 'full-deco', 'duo', 'combo', 'pedicure', 'galerie')),
  type text not null check (type in ('photo', 'video')),
  fichier text not null check (fichier ~ '^[a-z0-9-]+\.[a-z0-9]+$'),
  affiche text check (affiche ~ '^[a-z0-9-]+\.[a-z0-9]+$'),
  description text not null default '' check (char_length(description) <= 160),
  cadrage smallint not null default 50 check (cadrage between 0 and 100),
  ordre integer not null default 0,
  cree_le timestamptz not null default now()
);
alter table public.medias enable row level security;
revoke all on public.medias from anon, authenticated;
grant select on public.medias to anon, authenticated;
grant insert, update, delete on public.medias to authenticated;

create policy "Tout le monde voit" on public.medias for select to anon, authenticated using (true);
create policy "L'admin ajoute" on public.medias for insert to authenticated with check ((select public.est_admin()));
create policy "L'admin modifie" on public.medias for update to authenticated using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "L'admin supprime" on public.medias for delete to authenticated using ((select public.est_admin()));

-- Le dossier des fichiers : 50 Mo au plus, photos et vidéos seulement
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medias', 'medias', true, 52428800, array['image/jpeg', 'video/mp4', 'video/quicktime']);

create policy "L'admin liste les fichiers" on storage.objects for select to authenticated using (bucket_id = 'medias' and (select public.est_admin()));
create policy "L'admin envoie des fichiers" on storage.objects for insert to authenticated with check (bucket_id = 'medias' and (select public.est_admin()));
create policy "L'admin supprime des fichiers" on storage.objects for delete to authenticated using (bucket_id = 'medias' and (select public.est_admin()));
