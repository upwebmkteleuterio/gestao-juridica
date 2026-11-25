create or replace function public.relatorio_producao_semanal(p_inicio timestamptz, p_fim timestamptz)
returns table (
  advogado_id uuid,
  nome_completo text,
  perfil text,
  abertos bigint,
  protocolados bigint,
  com_comprovante bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    a.id,
    a.nome_completo,
    a.perfil::text,
    (select count(*) from public.tarefas_prazos t
      where t.advogado_id = a.id and t.etapa_kanban <> 'concluido' and t.arquivado_em is null),
    (select count(*) from public.tarefas_prazos t
      where t.advogado_id = a.id and t.concluido_em >= p_inicio and t.concluido_em < p_fim),
    (select count(*) from public.tarefas_prazos t
      where t.advogado_id = a.id and t.concluido_em >= p_inicio and t.concluido_em < p_fim
        and exists (select 1 from public.anexos an where an.tarefa_id = t.id))
  from public.advogados a
  where a.oculto_da_equipe = false
     or exists (select 1 from public.tarefas_prazos t
                 where t.advogado_id = a.id and t.concluido_em >= p_inicio and t.concluido_em < p_fim)
  order by 5 desc, 2
$$