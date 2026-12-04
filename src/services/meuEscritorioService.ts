import { diasAte } from "@/lib/format";
import { slaDeDataFatal } from "@/lib/sla";
import { supabase } from "@/integrations/supabase/client";
import type { SalaEscritorio } from "@/types";
import { mensagemDeErro } from "./erros";
import { relatoriosService } from "./relatoriosService";

interface ConsultaSala {
  inicio: string;
  fim: string;
  inicioAnterior: string;
  fimAnterior: string;
}

export const meuEscritorioService = {
  async obterSala(consulta: ConsultaSala): Promise<SalaEscritorio> {
    const [advogadosResult, tarefasResult, producaoAtual, producaoAnterior] = await Promise.all([
      supabase
        .from("advogados")
        .select("id, nome_completo, perfil, cargo, ativo_distribuicao, oculto_da_equipe, sexo")
        .order("nome_completo"),
      supabase
        .from("tarefas_prazos")
        .select("id, advogado_id, data_fatal")
        .neq("etapa_kanban", "concluido")
        .is("arquivado_em", null),
      relatoriosService.producaoSemanal(consulta.inicio, consulta.fim),
      relatoriosService.producaoSemanal(consulta.inicioAnterior, consulta.fimAnterior),
    ]);

    if (advogadosResult.error) throw new Error(mensagemDeErro(advogadosResult.error));
    if (tarefasResult.error) throw new Error(mensagemDeErro(tarefasResult.error));

    const tarefasPorAdvogado = new Map<string, Array<{ data_fatal: string | null }>>();
    for (const tarefa of tarefasResult.data ?? []) {
      if (!tarefa.advogado_id) continue;
      const tarefas = tarefasPorAdvogado.get(tarefa.advogado_id) ?? [];
      tarefas.push({ data_fatal: tarefa.data_fatal });
      tarefasPorAdvogado.set(tarefa.advogado_id, tarefas);
    }
    const atualPorAdvogado = new Map(producaoAtual.map((linha) => [linha.advogado_id, linha]));
    const anteriorPorAdvogado = new Map(producaoAnterior.map((linha) => [linha.advogado_id, linha]));

    const advogados = (advogadosResult.data ?? []).map((advogado) => {
      const tarefas = tarefasPorAdvogado.get(advogado.id) ?? [];
      const atual = atualPorAdvogado.get(advogado.id);
      const anterior = anteriorPorAdvogado.get(advogado.id);
      const entreguesSemana = (atual?.protocolados ?? 0) + (atual?.iniciais ?? 0);
      const entreguesAnterior = (anterior?.protocolados ?? 0) + (anterior?.iniciais ?? 0);
      return {
        id: advogado.id,
        nome_completo: advogado.nome_completo,
        perfil: advogado.perfil,
        cargo: advogado.cargo,
        ativo_distribuicao: advogado.ativo_distribuicao,
        sexo: advogado.sexo,
        em_aberto: tarefas.length,
        vencidos: tarefas.filter((tarefa) => (diasAte(tarefa.data_fatal) ?? 0) < 0).length,
        criticos: tarefas.filter((tarefa) => slaDeDataFatal(tarefa.data_fatal).critico).length,
        entregues_semana: entreguesSemana,
        entregues_anterior: entreguesAnterior,
        variacao: entreguesSemana - entreguesAnterior,
        protocolados: atual?.protocolados ?? 0,
        iniciais: atual?.iniciais ?? 0,
        iniciais_abertas: atual?.iniciais_abertas ?? 0,
        oculto_da_equipe: advogado.oculto_da_equipe,
      };
    }).filter((advogado) => advogado.oculto_da_equipe === false || advogado.em_aberto > 0 || advogado.entregues_semana > 0)
      .sort((a, b) => b.em_aberto - a.em_aberto || a.nome_completo.localeCompare(b.nome_completo, "pt-BR"));

    return {
      advogados: advogados.map(({ oculto_da_equipe: _oculto, ...advogado }) => advogado),
      totais: {
        em_aberto: advogados.reduce((total, advogado) => total + advogado.em_aberto, 0),
        vencidos: advogados.reduce((total, advogado) => total + advogado.vencidos, 0),
        entregues_semana: advogados.reduce((total, advogado) => total + advogado.entregues_semana, 0),
        sem_entrega: advogados.filter((advogado) => advogado.em_aberto > 0 && advogado.entregues_semana === 0).length,
      },
    };
  },
};
