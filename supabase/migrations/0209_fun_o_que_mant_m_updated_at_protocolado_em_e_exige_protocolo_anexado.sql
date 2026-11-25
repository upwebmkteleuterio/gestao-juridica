create or replace function public.atualizar_inicial()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status = 'protocolada' then
    if tg_op = 'UPDATE' then
      new.protocolado_em := coalesce(old.protocolado_em, now());
    else
      new.protocolado_em := coalesce(new.protocolado_em, now());
    end if;
    if not exists (
      select 1 from public.anexos a
      where a.inicial_id = new.id and a.categoria = 'protocolo'
    ) then
      raise exception 'Anexe o protocolo antes de marcar a inicial como protocolada.' using errcode = 'P0001';
    end if;
  else
    new.protocolado_em := null;
  end if;
  return new;
end;
$$