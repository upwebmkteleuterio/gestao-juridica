create or replace function public.reordenar_iniciais(p_ids uuid[])
returns integer
language plpgsql
set search_path to ''
as $function$
declare
  v_id uuid;
  v_indice integer := 1;
begin
  if public.perfil_do_usuario() is null then
    raise exception 'Entre no sistema para reorganizar as iniciais.';
  end if;

  if p_ids is null or array_length(p_ids, 1) is null then
    return 0;
  end if;

  foreach v_id in array p_ids loop
    update public.iniciais
       set ordem_lista = v_indice
     where id = v_id;
    v_indice := v_indice + 1;
  end loop;

  return v_indice - 1;
end;
$function$