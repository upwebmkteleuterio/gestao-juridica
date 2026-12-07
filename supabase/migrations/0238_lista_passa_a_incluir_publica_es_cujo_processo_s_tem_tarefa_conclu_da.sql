CREATE OR REPLACE FUNCTION public.pendencias_sem_tarefa()
 RETURNS TABLE (
   intimacao_id uuid,
   numero_processo text,
   data_disponibilizacao date,
   data_referencia date,
   tipo_documento text,
   tribunal_sigla text,
   orgao_julgador text,
   responsavel text,
   data_fatal_calculada date,
   prazo_extraido_texto text,
   resumo_ia text,
   texto text
 )
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  /* Publicação distribuída (em fila, com responsável) cujo processo NÃO tem
     nenhuma tarefa em andamento — tarefa concluída não conta como andamento.
     São exatamente as publicações que chegaram e não estão com ninguém. */
  select i.id,
         i.numero_processo,
         i.data_disponibilizacao,
         i.data_referencia,
         i.tipo_documento,
         i.tribunal_sigla,
         i.orgao_julgador,
         coalesce(a.nome_completo, '') as responsavel,
         i.data_fatal_calculada,
         coalesce(i.prazo_extraido_texto, '') as prazo_extraido_texto,
         coalesce(i.resumo_ia, '') as resumo_ia,
         left(coalesce(r.texto, ''), 2000) as texto
    from public.intimacoes i
    left join public.advogados a on a.id = i.advogado_id
    left join public.intimacoes_djen_raw r on r.id = i.raw_id
   where i.origem = 'djen'
     and i.arquivado_em is null
     and i.status_fluxo = 'fila'
     and not exists (
       select 1 from public.tarefas_prazos t
        where t.arquivado_em is null
          and t.etapa_kanban <> 'concluido'
          and (t.intimacao_id = i.id
           or upper(regexp_replace(t.numero_processo, '[^0-9A-Za-z]', '', 'g')) = i.numero_processo_normalizado)
     )
   order by i.data_disponibilizacao desc nulls last, i.numero_processo
$function$;