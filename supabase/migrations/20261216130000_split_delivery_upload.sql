-- Commit all groups atomically. Only the server-side queue may call this function.
create or replace function public.save_delivery_groups(p_id uuid,p_actor uuid,p_version timestamptz,p_groups jsonb,p_model text,p_resplit boolean)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  src delivery_notes%rowtype;
  g jsonb;
  doc jsonb;
  dest uuid;
  page_ids uuid[];
  total int;
  idx int := 0;
  pos int;
  first_path text;
begin
  select * into strict src from delivery_notes where id=p_id for update;
  if src.deleted_at is not null or src.updated_at is distinct from p_version
    or src.status <> (case when p_resplit then 'pending' else 'processing' end)::delivery_status
    then raise exception 'Pakbon gewijzigd'; end if;
  if p_resplit then
    if not exists(select 1 from profiles where id=p_actor and organization_id=src.organization_id and active and role='admin')
      or jsonb_array_length(p_groups)<2 or src.delivery_number is null
      or src.delivery_number is distinct from p_groups#>>'{0,extracted,delivery_number}'
      or src.ai_result#>'{extracted,items}' is distinct from
        (select coalesce(jsonb_agg(jsonb_build_object('description',description,'quantity',quantity,'unit',unit,'article_code',article_code,'ean',ean) order by line_number),'[]') from delivery_note_items where delivery_note_id=p_id)
      or jsonb_array_length(p_groups#>'{0,extracted,items}') <> jsonb_array_length(src.ai_result#>'{extracted,items}')
      or exists(select 1 from jsonb_array_elements(src.ai_result#>'{extracted,items}') with ordinality t(v,i)
        where coalesce(v->>'article_code',v->>'ean',v->>'description') is distinct from
          coalesce(p_groups->0->'extracted'->'items'->(i::int-1)->>'article_code',p_groups->0->'extracted'->'items'->(i::int-1)->>'ean',p_groups->0->'extracted'->'items'->(i::int-1)->>'description'))
      or exists(select 1 from jsonb_array_elements(p_groups) x where nullif(x#>>'{extracted,delivery_number}','') is null)
      then raise exception 'Bestaande pakbon niet veilig te splitsen'; end if;
  elsif src.supplier is not null or src.delivery_number is not null or src.article_summary is not null or src.delivery_date is not null
    or exists(select 1 from delivery_note_items where delivery_note_id=p_id) then raise exception 'Handmatige gegevens aanwezig';
  end if;
  select count(*) into total from delivery_note_pages where delivery_note_id=p_id;
  if total=0 or total is distinct from (select count(*) from jsonb_array_elements(p_groups) x cross join jsonb_array_elements_text(x->'ids') y)
    or total is distinct from (select count(distinct p.id) from jsonb_array_elements(p_groups) x cross join jsonb_array_elements_text(x->'ids') y(id)
      join delivery_note_pages p on p.id=y.id::uuid where p.delivery_note_id=p_id)
    then raise exception 'Onvolledige paginaverdeling'; end if;
  for g in select value from jsonb_array_elements(p_groups) loop
    idx := idx+1;
    doc := g->'extracted';
    page_ids := array(select value::uuid from jsonb_array_elements_text(g->'ids'));
    select storage_path into strict first_path from delivery_note_pages where id=page_ids[1] and delivery_note_id=p_id;
    if idx=1 then dest := p_id;
    else
      insert into delivery_notes(organization_id,branch_id,uploaded_by,photo_path,photo_delete_after,created_at)
      values(src.organization_id,src.branch_id,src.uploaded_by,first_path,src.photo_delete_after,src.created_at) returning id into dest;
    end if;
    if idx=1 and p_resplit then
      update delivery_notes set updated_at=now(), photo_path=first_path,
        ai_result=ai_result || jsonb_build_object('split_page_ids',g->'ids') where id=dest;
    else
      update delivery_notes set supplier=doc->>'supplier',delivery_number=doc->>'delivery_number',
        delivery_date=(doc->>'delivery_date')::date,article_summary=doc->>'article_summary',
        ai_confidence=(doc->>'confidence')::numeric,ai_result=g || jsonb_build_object('model',p_model),
        status='pending',photo_path=first_path,updated_at=now() where id=dest;
      insert into delivery_note_items(delivery_note_id,line_number,article_code,ean,description,quantity,unit)
        select dest,i::int,v->>'article_code',v->>'ean',v->>'description',(v->>'quantity')::numeric,v->>'unit'
        from jsonb_array_elements(doc->'items') with ordinality t(v,i);
    end if;
    insert into audit_logs(organization_id,actor_id,action,entity_type,entity_id,after_data)
      values(src.organization_id,p_actor,case when p_resplit and idx=1 then 'delivery_note.split' else 'delivery_note.ai_extracted' end,
      'delivery_note',dest::text,jsonb_build_object('source_id',p_id,'page_count',cardinality(page_ids),'item_count',jsonb_array_length(doc->'items'),'groups',jsonb_array_length(p_groups)));
    if idx>1 then
      for pos in 1..cardinality(page_ids) loop
        update delivery_note_pages set delivery_note_id=dest,page_number=pos where id=page_ids[pos] and delivery_note_id=p_id;
        if not found then raise exception 'Pagina gewijzigd'; end if;
      end loop;
    end if;
  end loop;
  pos := 0;
  for dest in select id from delivery_note_pages where delivery_note_id=p_id order by page_number loop
    pos := pos+1;
    update delivery_note_pages set page_number=pos where id=dest;
  end loop;
end $$;
revoke all on function public.save_delivery_groups(uuid,uuid,timestamptz,jsonb,text,boolean) from public,anon,authenticated;
grant execute on function public.save_delivery_groups(uuid,uuid,timestamptz,jsonb,text,boolean) to service_role;
