create function public.delivery_statistics(date_from date, date_to date, approved_only boolean)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with notes as (
    select n.id, n.branch_id, nullif(trim(regexp_replace(n.supplier, '[[:space:]]+', ' ', 'g')), '') supplier,
           coalesce(sum(i.quantity),0) units
    from public.delivery_notes n
    left join public.delivery_note_items i on i.delivery_note_id=n.id
    where n.deleted_at is null and (not approved_only or n.status='approved')
      and (date_from is null or n.delivery_date>=date_from)
      and (date_to is null or n.delivery_date<=date_to)
    group by n.id
  ), groups as (
    select b.id, b.name, min(n.supplier) supplier, count(n.id) notes, coalesce(sum(n.units),0) units
    from public.branches b left join notes n on n.branch_id=b.id
    where private.can_access_branch(b.id) and (b.active or n.id is not null)
    group by b.id, lower(n.supplier)
  )
  select coalesce(jsonb_agg(g),'[]'::jsonb) from groups g
$$;
revoke all on function public.delivery_statistics(date,date,boolean) from public, anon;
grant execute on function public.delivery_statistics(date,date,boolean) to authenticated;

