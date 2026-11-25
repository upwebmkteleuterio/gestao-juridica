import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Download } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeading,
  Panel,
  PanelHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrap,
} from "@/components/kit";
import { useProducaoSemanal } from "@/hooks";
import { useUiStore } from "@/store";
import { baixarArquivo, gerarCsv } from "@/lib/exportar";
import { dataArquivoSemana, obterSemana, proximaSemana, rotuloSemana, semanaAnterior } from "@/lib/semana";
import type { LinhaProducaoSemanal } from "@/types";

function variacaoTexto(valor: number): string {
  if (valor > 0) return `+${valor}`;
  if (valor < 0) return `−${Math.abs(valor)}`;
  return "0";
}

function baixarRelatorio(linhas: LinhaProducaoSemanal[], inicio: string, fim: string) {
  const cabecalhos = [
    "Advogado",
    "Protocolados na semana",
    "Em aberto",
    "Com comprovante",
    "Semana anterior",
    "Variação",
  ];
  const conteudo = gerarCsv(cabecalhos, linhas.map((linha) => [
    linha.nome_completo,
    String(linha.protocolados),
    String(linha.abertos),
    String(linha.com_comprovante),
    String(linha.anterior),
    variacaoTexto(linha.variacao),
  ]));
  baixarArquivo(`MG-producao-semanal-${dataArquivoSemana(inicio)}-a-${dataArquivoSemana(fim, -1)}.csv`, conteudo);
}

export default function Relatorios() {
  const setFiltroEsteira = useUiStore((estado) => estado.setFiltroEsteira);
  const [semana, setSemana] = useState(() => obterSemana(new Date()));
  const atual = obterSemana(new Date());
  const anterior = semanaAnterior(semana);
  const seguinte = proximaSemana(semana);
  const consulta = useProducaoSemanal({
    inicio: semana.inicio,
    fim: semana.fim,
    inicioAnterior: anterior.inicio,
    fimAnterior: anterior.fim,
  });
  const dados = consulta.data;
  const linhasAtencao = dados?.linhas.filter((linha) => linha.abertos > 0 && linha.protocolados === 0) ?? [];

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Relatórios · Produção"
        titulo="Produção semanal da equipe"
        descricao={'A produção entra quando a tarefa chega a "Protocolado" na esteira. A semana vai de domingo a sábado. Hoje o relatório conta apenas os prazos; as iniciais entram quando o módulo de iniciais estiver no ar.'}
      />

      <Panel className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span>Semana de {rotuloSemana(semana)}</span>
          {semana.inicio === atual.inicio ? <Badge variant="info">Semana em andamento</Badge> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setSemana(semanaAnterior(semana))} aria-label="Semana anterior">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />Semana anterior
          </Button>
          <Button variant="secondary" disabled={semana.inicio === atual.inicio} onClick={() => setSemana(atual)}>
            Semana atual
          </Button>
          <Button variant="secondary" disabled={seguinte.inicio.slice(0, 10) > atual.inicio.slice(0, 10)} onClick={() => setSemana(seguinte)} aria-label="Semana seguinte">
            Semana seguinte<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button variant="primary" disabled={!dados || consulta.isError} onClick={() => dados && baixarRelatorio(dados.linhas, semana.inicio, semana.fim)}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />Baixar planilha
          </Button>
        </div>
      </Panel>

      {consulta.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-28" />)}</div>
      ) : consulta.isError ? (
        <Panel><ErrorState titulo="Não foi possível carregar o relatório" descricao="Verifique a conexão e tente novamente." onRetry={() => void consulta.refetch()} /></Panel>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <KpiCard titulo="Protocolados na semana" valor={dados?.totalProtocolados ?? 0} tom="success" />
            <KpiCard titulo="Sem entrega na semana" valor={dados?.advogadosSemEntrega ?? 0} tom={(dados?.advogadosSemEntrega ?? 0) > 0 ? "urgent" : "default"} />
            <KpiCard titulo="Com comprovante anexado" valor={dados?.totalComprovantes ?? 0} contexto="Tarefas protocoladas com ao menos um comprovante." />
          </div>

          <Panel>
            <PanelHeader titulo="Precisa de atenção" descricao="Advogados com trabalho em aberto e nenhuma entrega nesta semana." />
            <div className="p-5">
              {linhasAtencao.length > 0 ? (
                <ul className="divide-y divide-border">
                  {linhasAtencao.map((linha) => (
                    <li key={linha.advogado_id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                      <Link
                        to="/esteira"
                        onClick={() => setFiltroEsteira({ responsavelId: linha.advogado_id, urgencia: "todos" })}
                        className="text-sm font-medium text-info hover:underline"
                      >
                        {linha.nome_completo}
                      </Link>
                      <span className="text-xs text-muted-foreground">{linha.abertos} {linha.abertos === 1 ? "tarefa em aberto" : "tarefas em aberto"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Alert severidade="success" titulo="Tudo em dia">Todos os advogados com trabalho em aberto entregaram algo nesta semana.</Alert>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader titulo="Produção por advogado" descricao="Ordenado por quem mais protocolou na semana." />
            {dados?.totalProtocolados === 0 ? (
              <EmptyState titulo="Nenhuma produção registrada nesta semana." />
            ) : (
              <TableWrap>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Advogado</TableHeaderCell>
                      <TableHeaderCell>Protocolados na semana</TableHeaderCell>
                      <TableHeaderCell>Em aberto</TableHeaderCell>
                      <TableHeaderCell>Com comprovante</TableHeaderCell>
                      <TableHeaderCell>Semana anterior</TableHeaderCell>
                      <TableHeaderCell>Variação</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dados?.linhas.map((linha) => (
                      <TableRow key={linha.advogado_id} data-testid={`relatorio-linha-${linha.advogado_id}`}>
                        <TableCell className="font-medium">
                          <Link
                            to="/esteira"
                            onClick={() => setFiltroEsteira({ responsavelId: linha.advogado_id, urgencia: "todos" })}
                            className="text-info hover:underline"
                          >
                            {linha.nome_completo}
                          </Link>
                        </TableCell>
                        <TableCell>{linha.protocolados}</TableCell>
                        <TableCell>{linha.abertos}</TableCell>
                        <TableCell>{linha.com_comprovante}</TableCell>
                        <TableCell>{linha.anterior}</TableCell>
                        <TableCell className={linha.variacao > 0 ? "font-semibold text-success" : linha.variacao < 0 ? "font-semibold text-danger" : "text-muted-foreground"}>
                          {variacaoTexto(linha.variacao)}
                        </TableCell>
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
