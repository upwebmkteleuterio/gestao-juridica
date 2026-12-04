import type { SexoAdvogado } from "./advogado";

export interface AdvogadoDaSala {
  id: string;
  nome_completo: string;
  perfil: string;
  cargo: string | null;
  ativo_distribuicao: boolean;
  sexo: SexoAdvogado | null;
  em_aberto: number;
  vencidos: number;
  criticos: number;
  entregues_semana: number;
  entregues_anterior: number;
  variacao: number;
  protocolados: number;
  iniciais: number;
  iniciais_abertas: number;
}

export interface SalaEscritorio {
  advogados: AdvogadoDaSala[];
  totais: {
    em_aberto: number;
    vencidos: number;
    entregues_semana: number;
    sem_entrega: number;
  };
}
