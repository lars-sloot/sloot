create index if not exists delivery_notes_recent_active_idx
  on public.delivery_notes (created_at desc, id desc) where deleted_at is null;

-- Keep branch and article visibility governed by the caller's row-level policies.
create or replace function public.delivery_note_list(
  search_term text, branch_filter text, status_filter text,
  date_from date, date_to date, requested_page integer
) returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  with matches as materialized (
    select n.id,n.created_at
    from delivery_notes n left join branches b on b.id=n.branch_id
    where n.deleted_at is null
      and (branch_filter='' or n.branch_id::text=branch_filter)
      and (status_filter='' or n.status::text=status_filter)
      and (date_from is null or n.delivery_date>=date_from)
      and (date_to is null or n.delivery_date<=date_to)
      and (search_term='' or strpos(lower(concat_ws(' ',n.supplier,n.delivery_number,b.name,n.article_summary)),lower(search_term))>0
        or exists (select 1 from delivery_note_items i where i.delivery_note_id=n.id
          and strpos(lower(concat_ws(' ',i.article_code,i.ean,i.description)),lower(search_term))>0))
  ), totals as (
    select count(*) as total, least(greatest(requested_page,1),greatest(1,(count(*)+24)/25)) as page from matches
  ), visible as (
    select id,created_at from matches order by created_at desc,id desc
    limit 25 offset (select (page-1)*25 from totals)
  )
  select jsonb_build_object('total',total,'page',page,'notes',coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',n.id,'supplier',n.supplier,'delivery_number',n.delivery_number,'delivery_date',n.delivery_date,
      'created_at',n.created_at,'status',n.status,'uploaded_by',n.uploaded_by,'branch_name',b.name,
      'item_count',(select count(*) from delivery_note_items i where i.delivery_note_id=n.id)
    ) order by v.created_at desc,v.id desc)
    from visible v join delivery_notes n on n.id=v.id left join branches b on b.id=n.branch_id
  ),'[]'::jsonb)) from totals
$$;
revoke all on function public.delivery_note_list(text,text,text,date,date,integer) from public,anon;
grant execute on function public.delivery_note_list(text,text,text,date,date,integer) to authenticated;
