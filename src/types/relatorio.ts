export interface ProducaoSemanalAdvogado {
  advogado_id: string;
  nome_completo: string;
  perfil: string;
  abertos: number;
  protocolados: number;
  com_comprovante: number;
  iniciais_abertas: number;
  iniciais: number;
}

export interface LinhaProducaoSemanal extends ProducaoSemanalAdvogado {
  anterior: number;
  variacao: number;
}
