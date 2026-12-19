create function public.article_history_branch(term text, requested_page integer, include_pending boolean, date_from date, date_to date, branch_filter uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
with matches as materialized (
 select n.id,n.supplier,n.delivery_number,n.delivery_date,n.status,n.created_at,b.name branch,
 i.line_number,i.description,i.article_code,i.ean,i.quantity,
 case when upper(trim(i.unit)) in ('ST','STK','STUK','STUKS','PC','PC.','PCS') then 'st.'
 else coalesce(nullif(upper(trim(i.unit)),''),'zonder eenheid') end unit
 from public.delivery_note_items i join public.delivery_notes n on n.id=i.delivery_note_id
 join public.branches b on b.id=n.branch_id
 where n.deleted_at is null
 and n.organization_id=(select private.current_organization_id())
 and (branch_filter is null or ((select private.is_admin()) and n.branch_id=branch_filter))
  and (n.status='approved' or (include_pending and n.status='pending'))
 and (date_from is null or n.delivery_date >= date_from)
 and (date_to is null or n.delivery_date <= date_to)
 and length(trim(term)) <= 150 and (
 trim(term)='' or
 (trim(term)<>'' and (
 strpos(lower(i.description),lower(trim(term)))>0 or
 strpos(lower(i.article_code),lower(trim(term)))>0 or strpos(lower(i.ean),lower(trim(term)))>0)))
), totals as (
 select count(distinct id) deliveries,count(*) lines,count(*) filter(where quantity is null) missing from matches
), units as (
 select unit,sum(quantity) amount from matches where quantity is not null group by unit
)
select jsonb_build_object('deliveries',deliveries,'lines',lines,'missing',missing,
 'amounts',coalesce((select jsonb_agg(u order by unit) from units u),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(m) from (select * from matches order by delivery_date desc nulls last,created_at desc,id,line_number
 limit 25 offset (greatest(1,least(requested_page,1000000))-1)*25) m),'[]'::jsonb)) from totals
$$;
revoke all on function public.article_history_branch(text,integer,boolean,date,date,uuid) from public,anon;
grant execute on function public.article_history_branch(text,integer,boolean,date,date,uuid) to authenticated;