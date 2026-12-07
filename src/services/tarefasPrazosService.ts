import { supabase } from "@/integrations/supabase/client";
import { diasAte } from "@/lib/format";
import { normalizarNumero } from "@/lib/numeracao";
import { dataLimiteCritico, slaDeDataFatal } from "@/lib/sla";
import type {
  AdvogadoCarga,
  CargaAdvogado,
  ConsultaArquivados,
  ConsultaEsteira,
  EtapaKanban,
  ID,
  ResultadoEsteira,
  ResumoProdutividadeEquipe,
  ResumoUrgenciaEsteira,
  TarefaPrazo,
  TarefaPrazoInput,
  UrgenciaEsteira,
} from "@/types";
import { mensagemDeErro } from "./erros";
import { buscarTodasAsLinhas } from "./paginacao";
import { criarRepositorioSupabase } from "./repositorioSupabase";

export const ETAPAS_KANBAN: EtapaKanban[] = ["fila", "redacao", "revisao", "pronto_protocolo", "concluido"];
const COLUNAS = "id, origem, intimacao_id, advogado_id, numero_processo, tipo_numeracao, cliente, cor, partes_resumo, tipo_peca, data_fatal, etapa_kanban, link_minuta, notas_internas, recibo_protocolo_url, data_ciencia, concluido_em, ordem_kanban, arquivado_em, dias_prazo, tipo_contagem_prazo, created_at, updated_at";
const COLUNAS_EMBED = `${COLUNAS}, intimacoes(tribunal_sigla, data_disponibilizacao, created_at)`;
const repositorio = criarRepositorioSupabase<TarefaPrazo, TarefaPrazoInput>({
  tabela: "tarefas_prazos",
  colunas: COLUNAS,
  montar: normalizar,
});

function normalizar(linha: TarefaPrazo): TarefaPrazo {
  return { ...linha, partes_resumo: linha.partes_resumo ?? "", tipo_peca: linha.tipo_peca ?? "" };
}

function semCampoApresentacao(input: TarefaPrazoInput): Omit<TarefaPrazoInput, "tribunal_sigla"> {
  const { tribunal_sigla, ...campos } = input;
  void tribunal_sigla;
  return campos;
}

function correspondeUrgencia(tarefa: TarefaPrazo, urgencia: UrgenciaEsteira): boolean {
  const sla = slaDeDataFatal(tarefa.data_fatal);
  const dias = diasAte(tarefa.data_fatal);
  switch (urgencia) {
    case "criticos": return sla.critico;
    case "hoje": return dias === 0;
    case "semana": return dias !== null && dias >= 0 && dias <= 7;
    case "em_dia": return !sla.critico && (dias === null || dias > 5);
    default: return true;
  }
}

function ordenarPorFatal(a: TarefaPrazo, b: TarefaPrazo): number {
  const fatalA = a.data_fatal ?? "9999-12-31";
  const fatalB = b.data_fatal ?? "9999-12-31";
  if (fatalA !== fatalB) return fatalA.localeCompare(fatalB);
  return a.tipo_peca.localeCompare(b.tipo_peca);
}

function ordenarColuna(a: TarefaPrazo, b: TarefaPrazo): number {
  const ordemA = a.ordem_kanban ?? Number.MAX_SAFE_INTEGER;
  const ordemB = b.ordem_kanban ?? Number.MAX_SAFE_INTEGER;
  return ordemA - ordemB || ordenarPorFatal(a, b);
}

interface TarefaComIntimacao extends TarefaPrazo {
  intimacoes?: {
    tribunal_sigla: string | null;
    data_disponibilizacao: string | null;
    created_at: string | null;
  } | null;
}

function comTribunal(linha: TarefaComIntimacao): TarefaPrazo {
  const { intimacoes, ...tarefa } = linha;
  return {
    ...normalizar(tarefa),
    tribunal_sigla: intimacoes?.tribunal_sigla ?? null,
    data_disponibilizacao: intimacoes?.data_disponibilizacao ?? null,
    capturada_em: intimacoes?.created_at ?? null,
  };
}

export const tarefasPrazosService = {
  ...repositorio,

  async create(input: TarefaPrazoInput): Promise<TarefaPrazo> {
    return repositorio.create(semCampoApresentacao(input));
  },

  async update(id: ID, input: Partial<TarefaPrazoInput>): Promise<TarefaPrazo> {
    const { tribunal_sigla, ...campos } = input;
    void tribunal_sigla;
    return repositorio.update(id, campos);
  },

  async getById(id: ID): Promise<TarefaPrazo | null> {
    const { data, error } = await supabase.from("tarefas_prazos").select(COLUNAS_EMBED).eq("id", id).maybeSingle();
    if (error) throw new Error(mensagemDeErro(error));
    return data ? comTribunal(data as unknown as TarefaComIntimacao) : null;
  },

  async moverEtapa(id: ID, etapa_kanban: EtapaKanban): Promise<TarefaPrazo> {
    const { data, error } = await supabase.from("tarefas_prazos").update({ etapa_kanban }).eq("id", id).select(COLUNAS).single();
    if (error) throw new Error(mensagemDeErro(error));
    return normalizar(data as unknown as TarefaPrazo);
  },

  async listarEsteira(consulta: ConsultaEsteira = {}): Promise<ResultadoEsteira> {
    const dados = await buscarTodasAsLinhas<TarefaComIntimacao>((inicio, fim) => {
      let query = supabase.from("tarefas_prazos").select(COLUNAS_EMBED).is("arquivado_em", null);
      if (consulta.responsavelId) query = query.eq("advogado_id", consulta.responsavelId);
      return query.order("id").range(inicio, fim);
    });
    const base = dados.map(comTribunal);
    const ativas = base.filter((tarefa) => tarefa.etapa_kanban !== "concluido");
    const resumo: ResumoUrgenciaEsteira = {
      criticos: ativas.filter((t) => correspondeUrgencia(t, "criticos")).length,
      hoje: ativas.filter((t) => correspondeUrgencia(t, "hoje")).length,
      semana: ativas.filter((t) => correspondeUrgencia(t, "semana")).length,
      emDia: ativas.filter((t) => correspondeUrgencia(t, "em_dia")).length,
      total: base.length,
    };
    const urgencia = consulta.urgencia ?? "todos";
    const filtradas = urgencia === "todos" ? base : ativas.filter((tarefa) => correspondeUrgencia(tarefa, urgencia));
    const colunas = ETAPAS_KANBAN.map((etapa) => ({
      etapa,
      tarefas: filtradas.filter((tarefa) => tarefa.etapa_kanban === etapa).sort(ordenarColuna),
    }));
    return {
      colunas,
      resumo,
      total: filtradas.length,
    };
  },

  async reordenarKanban(etapa: EtapaKanban, ids: ID[]): Promise<void> {
    const { error } = await supabase.rpc("reordenar_kanban", { p_etapa: etapa, p_ids: ids });
    if (error) throw new Error(mensagemDeErro(error));
  },

  async arquivar(id: ID): Promise<TarefaPrazo> {
    const { data, error } = await supabase.from("tarefas_prazos")
      .update({ arquivado_em: new Date().toISOString(), ordem_kanban: null })
      .eq("id", id).select(COLUNAS).single();
    if (error) throw new Error(mensagemDeErro(error));
    return normalizar(data as unknown as TarefaPrazo);
  },

  async desarquivar(id: ID): Promise<TarefaPrazo> {
    const { data, error } = await supabase.from("tarefas_prazos")
      .update({ arquivado_em: null }).eq("id", id).select(COLUNAS).single();
    if (error) throw new Error(mensagemDeErro(error));
    return normalizar(data as unknown as TarefaPrazo);
  },

  async listarArquivadas(consulta: ConsultaArquivados): Promise<TarefaPrazo[]> {
    const dados = await buscarTodasAsLinhas<TarefaComIntimacao>((inicio, fim) => {
      let query = supabase.from("tarefas_prazos").select(COLUNAS_EMBED)
        .not("arquivado_em", "is", null)
        .gte("arquivado_em", `${consulta.de}T00:00:00-03:00`)
        .lte("arquivado_em", `${consulta.ate}T23:59:59-03:00`);
      if (consulta.responsavelId) query = query.eq("advogado_id", consulta.responsavelId);
      return query.order("arquivado_em", { ascending: false }).order("id").range(inicio, fim);
    });
    return dados.map(comTribunal);
  },

  async listarPorAdvogado(advogado_id: ID): Promise<TarefaPrazo[]> {
    const dados = await buscarTodasAsLinhas<TarefaPrazo>((inicio, fim) =>
      supabase.from("tarefas_prazos").select(COLUNAS)
        .eq("advogado_id", advogado_id)
        .is("arquivado_em", null)
        .order("id")
        .range(inicio, fim),
    );
    return dados.map(normalizar);
  },

  async buscarPorNumero(numero: string): Promise<TarefaPrazo[]> {
    const dados = await buscarTodasAsLinhas<TarefaComIntimacao>((inicio, fim) =>
      supabase.from("tarefas_prazos").select(COLUNAS_EMBED).order("id").range(inicio, fim),
    );
    const chave = normalizarNumero(numero);
    return dados.map(comTribunal)
      .filter((tarefa) => normalizarNumero(tarefa.numero_processo) === chave);
  },

  async cargaPorAdvogado(): Promise<Record<ID, number>> {
    const { data, error } = await supabase.from("tarefas_prazos").select("advogado_id").neq("etapa_kanban", "concluido").is("arquivado_em", null);
    if (error) throw new Error(mensagemDeErro(error));
    return (data ?? []).reduce<Record<ID, number>>((carga, tarefa) => {
      carga[tarefa.advogado_id] = (carga[tarefa.advogado_id] ?? 0) + 1;
      return carga;
    }, {});
  },

  async listarCriticos(): Promise<TarefaPrazo[]> {
    const { data, error } = await supabase.from("tarefas_prazos").select(COLUNAS)
      .neq("etapa_kanban", "concluido")
      .is("arquivado_em", null)
      .not("data_fatal", "is", null)
      .lte("data_fatal", dataLimiteCritico())
      .order("data_fatal")
      .order("id");
    if (error) throw new Error(mensagemDeErro(error));
    return ((data ?? []) as unknown as TarefaPrazo[]).map(normalizar);
  },

  async contarAtivas(): Promise<number> {
    const { count, error } = await supabase.from("tarefas_prazos").select("id", { count: "exact", head: true }).neq("etapa_kanban", "concluido").is("arquivado_em", null);
    if (error) throw new Error(mensagemDeErro(error));
    return count ?? 0;
  },

  async obterCapacidade(): Promise<CargaAdvogado[]> {
    const [advogados, resumo] = await Promise.all([
      supabase.from("advogados").select("id, nome_completo").eq("oculto_da_equipe", false),
      supabase.rpc("resumo_produtividade_equipe", { p_limite_critico: dataLimiteCritico() }),
    ]);
    if (advogados.error) throw new Error(mensagemDeErro(advogados.error));
    if (resumo.error) throw new Error(mensagemDeErro(resumo.error));
    const porAdvogado = new Map(((resumo.data ?? []) as ResumoProdutividadeEquipe[]).map((linha) => [linha.advogado_id, linha]));
    return (advogados.data ?? []).map((advogado) => {
      const produtividade = porAdvogado.get(advogado.id);
      return {
        advogado_id: advogado.id,
        nome_completo: advogado.nome_completo,
        total: produtividade?.em_aberto ?? 0,
        criticos: produtividade?.criticos ?? 0,
      };
    }).sort((a, b) => b.total - a.total);
  },

  async obterProdutividadeEquipe(): Promise<AdvogadoCarga[]> {
    const [advogados, resumo] = await Promise.all([
      supabase.from("advogados").select("id, nome_completo, email_corporativo, oab_numero, oab_uf, perfil, ativo_distribuicao, oculto_da_equipe, cargo, data_ingresso"),
      supabase.rpc("resumo_produtividade_equipe", { p_limite_critico: dataLimiteCritico() }),
    ]);
    if (advogados.error) throw new Error(mensagemDeErro(advogados.error));
    if (resumo.error) throw new Error(mensagemDeErro(resumo.error));
    const porAdvogado = new Map(((resumo.data ?? []) as ResumoProdutividadeEquipe[]).map((linha) => [linha.advogado_id, linha]));
    return (advogados.data ?? []).map((advogado) => {
      const produtividade = porAdvogado.get(advogado.id);
      return {
        advogado_id: advogado.id,
        nome_completo: advogado.nome_completo,
        email_corporativo: advogado.email_corporativo,
        oab_numero: advogado.oab_numero ?? "",
        oab_uf: advogado.oab_uf ?? "",
        perfil: advogado.perfil,
        ativo_distribuicao: advogado.ativo_distribuicao,
        oculto_da_equipe: advogado.oculto_da_equipe,
        cargo: advogado.cargo,
        data_ingresso: advogado.data_ingresso,
        total_prazos: produtividade?.em_aberto ?? 0,
        criticos_48h: produtividade?.criticos ?? 0,
        concluidos: produtividade?.concluidos ?? 0,
      };
    }).filter((advogado) => !advogado.oculto_da_equipe || advogado.total_prazos > 0)
      .sort((a, b) => b.total_prazos - a.total_prazos);
  },

  async contarPorEtapa(): Promise<Record<EtapaKanban, number>> {
    const resultados = await Promise.all(ETAPAS_KANBAN.map((etapa) =>
      supabase.from("tarefas_prazos").select("id", { count: "exact", head: true }).eq("etapa_kanban", etapa),
    ));
    const contagem = {} as Record<EtapaKanban, number>;
    resultados.forEach((resultado, indice) => {
      if (resultado.error) throw new Error(mensagemDeErro(resultado.error));
      contagem[ETAPAS_KANBAN[indice]] = resultado.count ?? 0;
    });
    return contagem;
  },
};
