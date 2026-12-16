create table public.note_previews (
  page_id uuid primary key references public.delivery_note_pages(id) on delete cascade,
  webp_base64 text not null check (length(webp_base64) between 1 and 1500000)
);
alter table public.note_previews enable row level security;
revoke all on public.note_previews from anon, authenticated;
grant select on public.note_previews to authenticated;
grant select,insert,update,delete on public.note_previews to service_role;
create policy "Preview follows page permissions" on public.note_previews for select to authenticated
using (exists(select 1 from public.delivery_note_pages p where p.id=page_id));

create function public.clear_deleted_note_previews() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.note_previews v using public.delivery_note_pages p
  where p.delivery_note_id=new.id and v.page_id=p.id;
  return new;
end $$;
revoke all on function public.clear_deleted_note_previews() from public,anon,authenticated;
create trigger clear_deleted_note_previews after update of deleted_at on public.delivery_notes
for each row when (new.deleted_at is not null) execute function public.clear_deleted_note_previews();
