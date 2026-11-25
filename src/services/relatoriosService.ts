import { supabase } from "@/integrations/supabase/client";
import type { ProducaoSemanalAdvogado } from "@/types";
import { mensagemDeErro } from "./erros";

export const relatoriosService = {
  async producaoSemanal(inicio: string, fim: string): Promise<ProducaoSemanalAdvogado[]> {
    const { data, error } = await supabase.rpc("relatorio_producao_semanal", {
      p_inicio: inicio,
      p_fim: fim,
    });
    if (error) throw new Error(mensagemDeErro(error));
    return (data ?? []).map((linha) => ({
      advogado_id: linha.advogado_id,
      nome_completo: linha.nome_completo,
      perfil: linha.perfil,
      abertos: Number(linha.abertos),
      protocolados: Number(linha.protocolados),
      com_comprovante: Number(linha.com_comprovante),
      iniciais_abertas: Number(linha.iniciais_abertas),
      iniciais: Number(linha.iniciais),
    }));
  },
};
