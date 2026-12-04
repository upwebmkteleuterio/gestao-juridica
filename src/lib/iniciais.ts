import type { CorCaixinha, StatusInicial, TipoInicial } from "@/types";

export const CORES_INICIAL: Record<CorCaixinha, string> = {
  vermelho: "bg-red-500",
  laranja: "bg-orange-500",
  amarelo: "bg-yellow-400",
  verde: "bg-green-500",
  azul: "bg-blue-500",
  roxo: "bg-purple-500",
};

export const TONS_COR_INICIAL: CorCaixinha[] = ["vermelho", "laranja", "amarelo", "verde", "azul", "roxo"];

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
