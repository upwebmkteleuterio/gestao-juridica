export interface PendenciaSemTarefa {
  intimacao_id: string;
  numero_processo: string;
  data_disponibilizacao: string | null;
  data_referencia: string | null;
  tipo_documento: string | null;
  tribunal_sigla: string | null;
  orgao_julgador: string | null;
  responsavel: string | null;
  data_fatal_calculada: string | null;
  prazo_extraido_texto: string | null;
  resumo_ia: string | null;
  texto: string | null;
}
