import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button, Modal } from "@/components/kit";
import { copiarTexto } from "@/lib/areaTransferencia";
import type { LinhaProducaoSemanal } from "@/types";

export interface ResumoProducaoModalProps {
  open: boolean;
  onClose: () => void;
  /** Rótulo da semana exibida na tela (ex.: "16/11/2026 a 22/11/2026"). */
  periodo: string;
  linhas: LinhaProducaoSemanal[];
  /** Advogado do resumo; `null` monta o resumo da equipe inteira. */
  advogadoId: string | null;
}

function comSinal(valor: number): string {
  if (valor > 0) return `+${valor}`;
  if (valor < 0) return `−${Math.abs(valor)}`;
  return "0";
}

function emAberto(linha: LinhaProducaoSemanal): string {
  return `${linha.abertos} prazos e ${linha.iniciais_abertas} iniciais`;
}

function textoDoAdvogado(linha: LinhaProducaoSemanal, periodo: string): string {
  return [
    "Produção semanal — Magalhães & Gomes",
    `Semana de ${periodo}`,
    "",
    `Advogado: ${linha.nome_completo}`,
    `Prazos protocolados: ${linha.protocolados}`,
    `Iniciais protocoladas: ${linha.iniciais}`,
    `Total entregue: ${linha.protocolados + linha.iniciais}`,
    `Em aberto: ${emAberto(linha)}`,
    `Semana anterior: ${linha.anterior}`,
    `Variação: ${comSinal(linha.variacao)}`,
  ].join("\n");
}

function textoDaEquipe(linhas: LinhaProducaoSemanal[], periodo: string): string {
  const totalPrazos = linhas.reduce((total, linha) => total + linha.protocolados, 0);
  const totalIniciais = linhas.reduce((total, linha) => total + linha.iniciais, 0);
  const semEntrega = linhas.filter(
    (linha) => linha.abertos + linha.iniciais_abertas > 0 && linha.protocolados + linha.iniciais === 0,
  ).length;

  return [
    "Produção semanal — Magalhães & Gomes",
    `Semana de ${periodo}`,
    "",
    `Total entregue: ${totalPrazos + totalIniciais}`,
    `Prazos protocolados: ${totalPrazos}`,
    `Iniciais protocoladas: ${totalIniciais}`,
    `Sem entrega na semana: ${semEntrega} ${semEntrega === 1 ? "advogado" : "advogados"}`,
    "",
    "Por advogado (total entregue):",
    ...linhas.map(
      (linha) =>
        `- ${linha.nome_completo}: ${linha.protocolados + linha.iniciais} (prazos ${linha.protocolados} · iniciais ${linha.iniciais}) — em aberto: ${emAberto(linha)}`,
    ),
  ].join("\n");
}

/** Resumo da semana em texto simples, pronto para colar onde precisar. */
export function ResumoProducaoModal({ open, onClose, periodo, linhas, advogadoId }: ResumoProducaoModalProps) {
  const linha = advogadoId ? linhas.find((item) => item.advogado_id === advogadoId) ?? null : null;
  const texto = advogadoId
    ? linha
      ? textoDoAdvogado(linha, periodo)
      : ""
    : textoDaEquipe(linhas, periodo);

  async function copiar() {
    const copiado = await copiarTexto(texto);
    if (copiado) {
      toast.success("Resumo copiado. Cole onde precisar.");
      return;
    }
    toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      largura="max-w-xl"
      titulo={linha ? `Resumo de ${linha.nome_completo}` : "Resumo da produção da equipe"}
      descricao="Números da semana selecionada, prontos para copiar e enviar a quem precisar."
      footer={
        <Button variant="primary" onClick={() => void copiar()}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copiar
        </Button>
      }
    >
      <div className="rounded-sm border border-border bg-secondary/40 p-4">
        <pre
          data-testid="resumo-producao-texto"
          className="whitespace-pre-wrap break-words text-[11px] leading-relaxed text-foreground"
        >
          {texto}
        </pre>
      </div>
    </Modal>
  );
}

export default ResumoProducaoModal;
