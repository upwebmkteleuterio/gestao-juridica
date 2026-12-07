import type { DateOnly, ID, ISODate, PerfilUsuario } from "./common";

/**
 * Sexo informado no cadastro do profissional. Opcional: define apenas o visual
 * da figura na sala 3D de "Meu escritório".
 */
export type SexoAdvogado = "M" | "F";

/**
 * Tabela `advogados` — extensão do usuário de autenticação.
 * Armazena o perfil da equipe e a elegibilidade para a distribuição automática.
 */
export interface Advogado {
  id: ID;
  nome_completo: string;
  email_corporativo: string;
  oab_numero: string;
  oab_uf: string;
  perfil: PerfilUsuario;
  ativo_distribuicao: boolean;
  faz_iniciais: boolean;
  created_at: ISODate;
  /** Campos persistidos na tabela de advogados. */
  cargo?: string;
  data_ingresso?: DateOnly;
  sexo?: SexoAdvogado | null;
}

export type AdvogadoInput = Omit<Advogado, "id" | "created_at">;

export interface MembroEquipeInput {
  nome_completo: string;
  email_corporativo: string;
  oab_numero: string;
  oab_uf: string;
  perfil: PerfilUsuario;
  ativo_distribuicao: boolean;
  faz_iniciais: boolean;
  cargo?: string;
  data_ingresso?: DateOnly;
  sexo?: SexoAdvogado | null;
}

export interface CriarMembroEquipeInput extends MembroEquipeInput {
  pode_entrar: boolean;
  senha: string;
}

export interface AtualizarMembroEquipeInput extends MembroEquipeInput {
  id: ID;
}

export interface DefinirAcessoEquipeInput {
  id: ID;
  pode_entrar: boolean;
}

export interface AcessoAdvogado {
  id: ID;
  email: string;
  pode_entrar: boolean;
  banido_ate: ISODate | null;
}

/** Linha retornada pelo RPC `resumo_produtividade_equipe`. */
export interface ResumoProdutividadeEquipe {
  advogado_id: ID;
  em_aberto: number;
  concluidos: number;
  criticos: number;
}

/** Resumo de produtividade unido a `advogados` para os cards da Equipe. */
export interface AdvogadoCarga {
  advogado_id: ID;
  nome_completo: string;
  email_corporativo: string;
  oab_numero: string;
  oab_uf: string;
  perfil: PerfilUsuario;
  ativo_distribuicao: boolean;
  oculto_da_equipe: boolean;
  cargo?: string;
  data_ingresso?: DateOnly;
  total_prazos: number;
  criticos_48h: number;
  concluidos: number;
}
