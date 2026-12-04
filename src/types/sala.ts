import type { SexoAdvogado } from "./advogado";

/** Ordem de exibição dos advogados na sala e na lista do Meu escritório. */
export type OrdemSala = "az" | "za" | "maior" | "menor";

/** Qualidade de visualização da sala 3D; "auto" usa detecção automática. */
export type QualidadeSala = "auto" | "maxima" | "normal" | "baixa";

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
