create or replace function public.resumo_produtividade_equipe(p_limite_critico date)
returns table (advogado_id uuid, em_aberto integer, concluidos integer, criticos integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.advogado_id,
         count(*) filter (where t.etapa_kanban <> 'concluido' and t.arquivado_em is null)::integer as em_aberto,
         count(*) filter (where t.etapa_kanban = 'concluido')::integer as concluidos,
         count(*) filter (
           where t.etapa_kanban <> 'concluido'
             and t.arquivado_em is null
             and t.data_fatal is not null
             and t.data_fatal <= p_limite_critico
         )::integer as criticos
    from public.tarefas_prazos t
   group by t.advogado_id;
$$