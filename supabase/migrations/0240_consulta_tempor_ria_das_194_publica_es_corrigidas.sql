CREATE OR REPLACE FUNCTION public.correcao_pendencias_criadas()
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
  /* TEMPORÁRIA — lista das publicações que ficaram sem cartão na esteira e
     foram recolocadas na correção de 07/12/2026 21:00 (lote único, 194 itens).
     Serve só para o escritório conferir o que foi corrigido. */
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
    from public.tarefas_prazos t
    join public.intimacoes i on i.id = t.intimacao_id
    left join public.advogados a on a.id = t.advogado_id
    left join public.intimacoes_djen_raw r on r.id = i.raw_id
   where t.origem = 'djen'
     and t.created_at >= '2026-12-07 21:00:00+00'
     and t.created_at < '2026-12-07 21:01:00+00'
   order by i.data_disponibilizacao desc nulls last, i.numero_processo
$function$;