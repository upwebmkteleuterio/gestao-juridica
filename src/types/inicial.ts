import type { CorCaixinha, DateOnly, ID, ISODate, TipoNumeracao } from "./common";

export type TipoInicial = "inicial" | "defesa" | "recurso" | "outro";
export type StatusInicial = "pendente" | "protocolada";

export interface Inicial {
  id: ID;
  cliente: string;
  tipo: TipoInicial;
  tipo_outro: string | null;
  assunto: string | null;
  responsavel_id: ID;
  numero_processo: string | null;
  tipo_numeracao: TipoNumeracao;
  data_fatal: DateOnly | null;
  observacoes: string | null;
  status: StatusInicial;
  cor: CorCaixinha | null;
  ordem_lista: number | null;
  protocolado_em: ISODate | null;
  criado_por: ID | null;
  created_at: ISODate;
  updated_at: ISODate;
}

export type InicialInput = Pick<Inicial, "cliente" | "tipo" | "tipo_outro" | "assunto" | "responsavel_id" | "numero_processo" | "tipo_numeracao" | "data_fatal" | "observacoes" | "cor">;

export interface ConsultaIniciais {
  responsavelId?: ID | null;
  status?: StatusInicial | "todas";
  busca?: string;
  limite?: number;
}
