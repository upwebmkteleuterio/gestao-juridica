import { useQuery } from "@tanstack/react-query";
import { relatoriosService } from "@/services";
import type { LinhaProducaoSemanal } from "@/types";

interface ConsultaProducaoSemanal {
  inicio: string;
  fim: string;
  inicioAnterior: string;
  fimAnterior: string;
}

export const relatoriosKeys = {
  producaoSemanal: (consulta: ConsultaProducaoSemanal) =>
    ["relatorios", "producao-semanal", consulta] as const,
};

export function useProducaoSemanal(consulta: ConsultaProducaoSemanal) {
  return useQuery({
    queryKey: relatoriosKeys.producaoSemanal(consulta),
    queryFn: async () => {
      const [atual, semanaPassada] = await Promise.all([
        relatoriosService.producaoSemanal(consulta.inicio, consulta.fim),
        relatoriosService.producaoSemanal(consulta.inicioAnterior, consulta.fimAnterior),
      ]);
      const anteriorPorAdvogado = new Map(
        semanaPassada.map((linha) => [linha.advogado_id, linha.protocolados]),
      );
      const linhas: LinhaProducaoSemanal[] = atual
        .map((linha) => {
          const anterior = anteriorPorAdvogado.get(linha.advogado_id) ?? 0;
          return { ...linha, anterior, variacao: linha.protocolados - anterior };
        })
        .sort((a, b) => b.protocolados - a.protocolados || a.nome_completo.localeCompare(b.nome_completo, "pt-BR"));
      return {
        linhas,
        totalProtocolados: linhas.reduce((total, linha) => total + linha.protocolados, 0),
        advogadosSemEntrega: linhas.filter((linha) => linha.abertos > 0 && linha.protocolados === 0).length,
        totalComprovantes: linhas.reduce((total, linha) => total + linha.com_comprovante, 0),
      };
    },
  });
}
