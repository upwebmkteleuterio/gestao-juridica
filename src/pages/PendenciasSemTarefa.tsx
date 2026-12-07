import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Download, FileText } from "lucide-react";
import { Badge, Button, EmptyState, ErrorState, PageHeading, Panel, Skeleton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrap } from "@/components/kit";
import { usePendenciasSemTarefa } from "@/hooks/usePendenciasSemTarefa";
import { formatarData, formatarNumeroProcesso, truncar } from "@/lib/format";
import { normalizarNumero } from "@/lib/numeracao";
import { baixarArquivo, gerarCsv } from "@/lib/exportar";
import type { PendenciaSemTarefa } from "@/types/pendenciaSemTarefa";

const CABECALHOS = [
  "Processo",
  "Data da publicação",
  "Tipo do documento",
  "Tribunal / órgão",
  "Responsável",
  "Prazo extraído",
  "Trecho do teor",
];

function textoSimples(html: string | null): string {
  if (!html) return "";
  const documento = new DOMParser().parseFromString(html, "text/html");
  documento.querySelectorAll("script, style").forEach((elemento) => elemento.remove());
  return (documento.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

function dataArquivo(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dataGeracao(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
}

function numeroDeProcessos(linhas: PendenciaSemTarefa[]): number {
  return new Set(linhas.map((linha) => normalizarNumero(linha.numero_processo))).size;
}

function linhaExportacao(linha: PendenciaSemTarefa[], limiteTexto: number): string[][] {
  return linha.map((item) => [
    formatarNumeroProcesso(item.numero_processo),
    formatarData(item.data_disponibilizacao),
    item.tipo_documento ?? "—",
    [item.tribunal_sigla, item.orgao_julgador].filter(Boolean).join(" / ") || "—",
    item.responsavel ?? "—",
    item.prazo_extraido_texto ?? "—",
    truncar(textoSimples(item.texto), limiteTexto),
  ]);
}

function baixarExcel(linhas: PendenciaSemTarefa[]) {
  const csv = gerarCsv(CABECALHOS, linhaExportacao(linhas, 600));
  baixarArquivo(`pendencias-sem-tarefa-${dataArquivo()}.csv`, csv);
}

function baixarPdf(linhas: PendenciaSemTarefa[]) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const geradoEm = dataGeracao();
  const desenharCabecalho = () => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(14);
    pdf.text("Publicações distribuídas sem tarefa na esteira", 10, 12);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(`Gerado em ${geradoEm} · Total: ${linhas.length} publicações`, 10, 18);
  };

  autoTable(pdf, {
    head: [CABECALHOS],
    body: linhaExportacao(linhas, 600),
    startY: 23,
    margin: { top: 23, right: 10, bottom: 10, left: 10 },
    styles: { font: "helvetica", fontSize: 7, cellPadding: 2, overflow: "linebreak", valign: "top" },
    headStyles: { fillColor: [22, 43, 70], textColor: 255, fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 34 },
      1: { cellWidth: 23 },
      2: { cellWidth: 29 },
      3: { cellWidth: 45 },
      4: { cellWidth: 28 },
      5: { cellWidth: 36 },
      6: { cellWidth: 82 },
    },
    didDrawPage: () => desenharCabecalho(),
  });
  pdf.save(`pendencias-sem-tarefa-${dataArquivo()}.pdf`);
}

export default function PendenciasSemTarefa() {
  const consulta = usePendenciasSemTarefa();
  const linhas = consulta.data ?? [];
  const totalProcessos = numeroDeProcessos(linhas);
  const downloadsDesabilitados = consulta.isLoading || linhas.length === 0;

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Temporário · somente leitura"
        titulo="Pendências sem tarefa"
        descricao="Publicações distribuídas a um advogado que ainda não geraram tarefa na esteira."
        acoes={
          <>
            <Button onClick={() => baixarExcel(linhas)} disabled={downloadsDesabilitados}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Baixar Excel
            </Button>
            <Button variant="secondary" onClick={() => baixarPdf(linhas)} disabled={downloadsDesabilitados}>
              <FileText className="h-4 w-4" aria-hidden="true" />
              Baixar PDF
            </Button>
          </>
        }
      />

      {consulta.isLoading ? (
        <Panel className="space-y-3 p-5" aria-label="Carregando publicações">
          <Skeleton className="h-5 w-64" />
          <Skeleton className="h-32" />
        </Panel>
      ) : consulta.isError ? (
        <Panel>
          <ErrorState
            titulo="Não foi possível carregar as pendências"
            descricao="Tente novamente. Nenhum dado foi alterado."
            onRetry={() => void consulta.refetch()}
          />
        </Panel>
      ) : (
        <>
          <Panel className="flex flex-wrap items-center gap-3 px-5 py-4" data-testid="resumo-pendencias">
            <Badge variant="warning">{linhas.length} {linhas.length === 1 ? "publicação" : "publicações"}</Badge>
            <span className="text-sm text-muted-foreground">
              em {totalProcessos} {totalProcessos === 1 ? "processo" : "processos"}
            </span>
          </Panel>

          <Panel>
            {linhas.length === 0 ? (
              <EmptyState
                titulo="Nenhuma publicação sem tarefa"
                descricao="Não há publicações distribuídas que estejam sem uma tarefa correspondente na esteira."
              />
            ) : (
              <TableWrap>
                <Table aria-label="Publicações sem tarefa na esteira">
                  <TableHead>
                    <TableRow>
                      {CABECALHOS.map((cabecalho) => (
                        <TableHeaderCell key={cabecalho}>{cabecalho}</TableHeaderCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {linhas.map((linha) => (
                      <TableRow key={linha.intimacao_id}>
                        <TableCell className="font-medium">{formatarNumeroProcesso(linha.numero_processo)}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatarData(linha.data_disponibilizacao)}</TableCell>
                        <TableCell>{linha.tipo_documento || "—"}</TableCell>
                        <TableCell>{[linha.tribunal_sigla, linha.orgao_julgador].filter(Boolean).join(" / ") || "—"}</TableCell>
                        <TableCell>{linha.responsavel || "—"}</TableCell>
                        <TableCell>{linha.prazo_extraido_texto || "—"}</TableCell>
                        <TableCell className="min-w-64 max-w-xl whitespace-normal">{truncar(textoSimples(linha.texto), 300) || "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
