create or replace function public.relatorio_producao_semanal(p_inicio timestamp with time zone, p_fim timestamp with time zone)
returns table(advogado_id uuid, nome_completo text, perfil text, abertos bigint, protocolados bigint, com_comprovante bigint, iniciais_abertas bigint, iniciais bigint)
language sql
stable
set search_path to ''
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
        and exists (select 1 from public.anexos an where an.tarefa_id = t.id)),
    (select count(*) from public.iniciais i
      where i.responsavel_id = a.id and i.status <> 'protocolada'),
    (select count(*) from public.iniciais i
      where i.responsavel_id = a.id and i.protocolado_em >= p_inicio and i.protocolado_em < p_fim)
  from public.advogados a
  where a.oculto_da_equipe = false
     or exists (select 1 from public.tarefas_prazos t
                 where t.advogado_id = a.id and t.concluido_em >= p_inicio and t.concluido_em < p_fim)
     or exists (select 1 from public.iniciais i
                 where i.responsavel_id = a.id and i.protocolado_em >= p_inicio and i.protocolado_em < p_fim)
  order by 5 desc, 8 desc, 2
$$