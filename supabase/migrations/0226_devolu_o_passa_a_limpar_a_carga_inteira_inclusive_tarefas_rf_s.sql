create or replace function public.devolver_distribuicao(p_advogado_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_devolvidas uuid[];
  v_removidas integer;
  v_arquivadas integer;
  v_mantidas integer;
begin
  if public.perfil_do_usuario() is distinct from 'admin' then
    raise exception 'Apenas administradores podem devolver a distribuição.';
  end if;

  if p_advogado_id is null then
    raise exception 'Informe o profissional.';
  end if;

  /* Publicações que voltam ao painel: as em fila com este advogado, exceto as
     que só têm trabalho já protocolado (essas ficam concluídas com ele). */
  with alvo as (
    select i.id
      from public.intimacoes i
     where i.advogado_id = p_advogado_id
       and i.status_fluxo = 'fila'
       and (
         exists (
           select 1 from public.tarefas_prazos t
            where t.intimacao_id = i.id
              and t.arquivado_em is null
              and t.etapa_kanban <> 'concluido'
         )
         or not exists (
           select 1 from public.tarefas_prazos t
            where t.intimacao_id = i.id
              and t.arquivado_em is null
         )
       )
  ),
  /* Tarefas da fila das publicações devolvidas: nunca foram começadas e a
     publicação volta ao painel, então saem de vez. */
  removidas as (
    delete from public.tarefas_prazos t
     using alvo a
     where t.intimacao_id = a.id
       and t.arquivado_em is null
       and t.etapa_kanban = 'fila'
    returning t.id
  ),
  /* Todo o resto da carga sai do quadro preservado: tarefas já iniciadas e
     também as que perderam a publicação (intimacao_id nulo, criado pelo
     ON DELETE SET NULL) — sem isso a carga do advogado nunca zera. */
  arquivadas as (
    update public.tarefas_prazos t
       set arquivado_em = now(),
           ordem_kanban = null
     where t.advogado_id = p_advogado_id
       and t.arquivado_em is null
       and t.etapa_kanban <> 'concluido'
       and not (t.etapa_kanban = 'fila' and exists (select 1 from alvo a where a.id = t.intimacao_id))
    returning t.id
  ),
  revertidas as (
    update public.intimacoes i
       set advogado_id = null,
           status_fluxo = 'triagem',
           distribuido_em = null
      from alvo a
     where i.id = a.id
    returning i.id
  )
  select coalesce(array_agg(id), '{}'::uuid[]),
         (select count(*)::integer from removidas),
         (select count(*)::integer from arquivadas)
    into v_devolvidas, v_removidas, v_arquivadas
    from revertidas;

  /* O que permanece com o advogado: peças já protocoladas. */
  select count(*)::integer into v_mantidas
    from public.tarefas_prazos t
   where t.advogado_id = p_advogado_id
     and t.arquivado_em is null
     and t.etapa_kanban = 'concluido';

  return jsonb_build_object(
    'advogado_id', p_advogado_id,
    'devolvidas', coalesce(array_length(v_devolvidas, 1), 0),
    'tarefas_removidas', coalesce(v_removidas, 0),
    'tarefas_arquivadas', coalesce(v_arquivadas, 0),
    'mantidas', coalesce(v_mantidas, 0),
    'intimacao_ids', to_jsonb(v_devolvidas),
    'devolvido_em', to_jsonb(now())
  );
end;
$function$