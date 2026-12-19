alter table public.delivery_notes add column duplicate_confirmed_key text;

-- Only compare notes visible to this caller. An approved match takes precedence.
create function public.note_duplicates() returns jsonb language sql stable security invoker set search_path='' as $$
with candidates as (
 select n.id,n.status,n.created_at,n.supplier,n.delivery_number,n.duplicate_confirmed_key,b.name branch,
   jsonb_build_array(n.organization_id,lower(regexp_replace(trim(n.supplier),'[[:space:]]+',' ','g')),
     lower(regexp_replace(n.delivery_number,'[[:space:]]+','','g')))::text match_key
 from public.delivery_notes n join public.branches b on b.id=n.branch_id
 where n.deleted_at is null and n.status in ('pending','approved')
 and n.supplier ~ '[[:alnum:]]' and n.delivery_number ~ '[[:alnum:]]'
), ranked as (
 select *,first_value(id) over(partition by match_key order by (status='approved') desc,created_at,id) original
 from candidates
)
select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'original',o.id,'supplier',r.supplier,'number',r.delivery_number,
 'branch',r.branch,'existingBranch',o.branch,'created',o.created_at,'key',r.match_key) order by r.created_at desc),'[]'::jsonb)
from ranked r join candidates o on o.id=r.original
where r.id<>r.original and r.status='pending' and r.duplicate_confirmed_key is distinct from r.match_key
$$;

create function public.keep_duplicate(target uuid, original_id uuid, expected_key text) returns boolean language plpgsql security invoker set search_path='' as $$
declare org uuid;
begin
 select organization_id into org from public.delivery_notes where id=target and status='pending' for update;
 if org is null or not exists(select 1 from jsonb_array_elements(public.note_duplicates()) d
   where d->>'id'=target::text and d->>'original'=original_id::text and d->>'key'=expected_key) then return false; end if;
 update public.delivery_notes set duplicate_confirmed_key=expected_key,updated_at=now() where id=target;
 if not found then return false; end if;
 insert into public.audit_logs(organization_id,actor_id,entity_type,entity_id,action,after_data)
 values(org,auth.uid(),'delivery_note',target::text,'delivery_note.duplicate_kept',jsonb_build_object('original_id',original_id));
 return true;
end $$;

create function public.article_history(term text, requested_page integer, include_pending boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
with matches as materialized (
 select n.id,n.supplier,n.delivery_number,n.delivery_date,n.status,n.created_at,b.name branch,
 i.line_number,i.description,i.article_code,i.ean,i.quantity,
 case when upper(trim(i.unit)) in ('ST','STK','STUK','STUKS','PC','PC.','PCS') then 'st.'
 else coalesce(nullif(upper(trim(i.unit)),''),'zonder eenheid') end unit
 from public.delivery_note_items i join public.delivery_notes n on n.id=i.delivery_note_id
 join public.branches b on b.id=n.branch_id
 where n.deleted_at is null and (n.status='approved' or (include_pending and n.status='pending'))
 and length(trim(term)) between 1 and 150 and (
 strpos(lower(i.description),lower(trim(term)))>0 or
 strpos(lower(i.article_code),lower(trim(term)))>0 or strpos(lower(i.ean),lower(trim(term)))>0)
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
revoke all on function public.note_duplicates(),public.keep_duplicate(uuid,uuid,text),public.article_history(text,integer,boolean) from public,anon;
grant execute on function public.note_duplicates(),public.keep_duplicate(uuid,uuid,text),public.article_history(text,integer,boolean) to authenticated;
