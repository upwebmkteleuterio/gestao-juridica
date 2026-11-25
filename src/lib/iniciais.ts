import type { StatusInicial, TipoInicial } from "@/types";

export const ROTULOS_TIPO_INICIAL: Record<TipoInicial, string> = {
  inicial: "Petição inicial",
  defesa: "Defesa/contestação",
  recurso: "Recurso",
  outro: "Outro",
};

export const OPCOES_TIPO_INICIAL = Object.entries(ROTULOS_TIPO_INICIAL).map(([valor, rotulo]) => ({
  valor: valor as TipoInicial,
  rotulo,
}));

export const ROTULOS_STATUS_INICIAL: Record<StatusInicial, string> = {
  pendente: "Pendente para ser feita",
  protocolada: "Protocolada",
};
