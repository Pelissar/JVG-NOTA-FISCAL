-- Preserva a NF-e dos cadastros anteriores e permite planejar outros modelos por estabelecimento.
alter table public.jvg_companies
  add column fiscal_documents text[] not null default array['nfe']::text[],
  add constraint jvg_companies_fiscal_documents_check check (
    fiscal_documents <@ array['nfe','nfce','nfse','cte','mdfe','outro']::text[]
    and array_position(fiscal_documents, null) is null
  ),
  drop constraint jvg_companies_tax_regime_check,
  add constraint jvg_companies_tax_regime_check check (
    tax_regime in ('a_confirmar','mei','simples_nacional','simples_excesso','lucro_presumido','lucro_real','outro')
  );

alter table public.jvg_companies alter column tax_regime set default 'a_confirmar',
  alter column fiscal_documents set default '{}'::text[];

-- A conta e suas escolhas iniciais são gravadas na mesma transação.
create function public.jvg_register_company(
  p_user_id uuid, p_email text, p_company_name text, p_tax_regime text, p_documents text[]
) returns table (tenant_id uuid, company_id uuid)
language plpgsql security invoker set search_path = ''
as $body$
declare
  v_link record;
begin
  if current_user <> 'service_role' then
    raise exception 'Operação somente de servidor' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 0));
  select cm.tenant_id, cm.company_id into v_link from public.jvg_company_memberships cm
    where cm.user_id = p_user_id and cm.active order by cm.created_at, cm.company_id limit 1;
  if not found then
    select * into strict v_link from public.jvg_register_authenticated_pilot(p_user_id, p_email, p_company_name);
    update public.jvg_companies c set tax_regime = p_tax_regime, fiscal_documents = p_documents
      where c.id = v_link.company_id and c.tenant_id = v_link.tenant_id;
  end if;
  return query select v_link.tenant_id, v_link.company_id;
end;
$body$;

revoke all on function public.jvg_register_company(uuid,text,text,text,text[]) from public, anon, authenticated;
grant execute on function public.jvg_register_company(uuid,text,text,text,text[]) to service_role;
