import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Copy, Download } from "lucide-react";
import { Alert, Badge, Button, EmptyState, ErrorState, KpiCard, PageHeading, Panel, PanelHeader, Skeleton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrap } from "@/components/kit";
import { ResumoProducaoModal } from "@/components/relatorios";
import { useCorrecaoPendencias, useProducaoSemanal } from "@/hooks";
import { useUiStore } from "@/store";
import { baixarArquivo, gerarCsv } from "@/lib/exportar";
import { formatarData, formatarNumeroProcesso } from "@/lib/format";
import { dataArquivoSemana, obterSemana, proximaSemana, rotuloSemana, semanaAnterior } from "@/lib/semana";
import type { LinhaProducaoSemanal, PendenciaSemTarefa } from "@/types";

function variacaoTexto(valor: number): string {
  if (valor > 0) return `+${valor}`;
  if (valor < 0) return `−${Math.abs(valor)}`;
  return "0";
}

function baixarRelatorio(linhas: LinhaProducaoSemanal[], inicio: string, fim: string) {
  const cabecalhos = ["Advogado", "Protocolados na semana", "Iniciais na semana", "Total", "Em aberto", "Iniciais em aberto", "Semana anterior", "Variação"];
  const conteudo = gerarCsv(cabecalhos, linhas.map((linha) => [linha.nome_completo, String(linha.protocolados), String(linha.iniciais), String(linha.protocolados + linha.iniciais), String(linha.abertos), String(linha.iniciais_abertas), String(linha.anterior), variacaoTexto(linha.variacao)]));
  baixarArquivo(`MG-producao-semanal-${dataArquivoSemana(inicio)}-a-${dataArquivoSemana(fim, -1)}.csv`, conteudo);
}

// TEMPORÁRIO: exporta as publicações da correção de 07/12/2026 para conferência do gestor.
function baixarCorrecaoPendencias(linhas: PendenciaSemTarefa[]) {
  const cabecalhos = ["Processo", "Data da publicação", "Tipo do documento", "Tribunal / órgão", "Responsável", "Prazo extraído", "Data fatal", "Trecho do teor"];
  const conteudo = gerarCsv(cabecalhos, linhas.map((linha) => {
    const texto = linha.texto
      ? new DOMParser().parseFromString(linha.texto, "text/html").body.textContent ?? ""
      : "";
    const trecho = texto.replace(/\s+/g, " ").trim();
    const tribunalOrgao = [linha.tribunal_sigla, linha.orgao_julgador]
      .filter((valor) => valor?.trim())
      .join(" / ") || "—";
    return [
      formatarNumeroProcesso(linha.numero_processo),
      formatarData(linha.data_disponibilizacao),
      linha.tipo_documento || "—",
      tribunalOrgao,
      linha.responsavel || "—",
      linha.prazo_extraido_texto || "—",
      formatarData(linha.data_fatal_calculada),
      trecho ? `${trecho.slice(0, 600)}${trecho.length > 600 ? "…" : ""}` : "—",
    ];
  }));
  const hoje = new Date();
  const dataHoje = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  baixarArquivo(`MG-correcao-pendencias-${dataHoje}.csv`, conteudo);
}

export default function Relatorios() {
  const setFiltroEsteira = useUiStore((estado) => estado.setFiltroEsteira);
  const setFiltroIniciais = useUiStore((estado) => estado.setFiltroIniciais);
  const [semana, setSemana] = useState(() => obterSemana(new Date()));
  const [resumo, setResumo] = useState<{ advogadoId: string | null } | null>(null);
  const atual = obterSemana(new Date());
  const anterior = semanaAnterior(semana);
  const seguinte = proximaSemana(semana);
  const consulta = useProducaoSemanal({ inicio: semana.inicio, fim: semana.fim, inicioAnterior: anterior.inicio, fimAnterior: anterior.fim });
  const correcaoPendencias = useCorrecaoPendencias();
  const dados = consulta.data;
  const linhasAtencao = dados?.linhas.filter((linha) => linha.abertos + linha.iniciais_abertas > 0 && linha.protocolados + linha.iniciais === 0) ?? [];

  return <div className="space-y-6">
    <PageHeading eyebrow="Relatórios · Produção" titulo="Produção semanal da equipe" descricao="A produção reúne prazos protocolados na esteira e iniciais protocoladas. A semana vai de domingo a sábado." />
    <Panel className="flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" /><span>Semana de {rotuloSemana(semana)}</span>{semana.inicio === atual.inicio ? <Badge variant="info">Semana em andamento</Badge> : null}</div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setSemana(semanaAnterior(semana))} aria-label="Semana anterior"><ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />Semana anterior</Button>
        <Button variant="secondary" disabled={semana.inicio === atual.inicio} onClick={() => setSemana(atual)}>Semana atual</Button>
        <Button variant="secondary" disabled={seguinte.inicio.slice(0, 10) > atual.inicio.slice(0, 10)} onClick={() => setSemana(seguinte)} aria-label="Semana seguinte">Semana seguinte<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></Button>
        <Button variant="secondary" disabled={!dados || consulta.isError} onClick={() => setResumo({ advogadoId: null })}><Copy className="h-3.5 w-3.5" aria-hidden="true" />Copiar resumo da equipe</Button>
        <Button variant="primary" disabled={!dados || consulta.isError} onClick={() => dados && baixarRelatorio(dados.linhas, semana.inicio, semana.fim)}><Download className="h-3.5 w-3.5" aria-hidden="true" />Baixar planilha</Button>
        {/* TEMPORÁRIO: remover após a conferência da correção de 07/12/2026. */}
        <Button variant="secondary" disabled={!correcaoPendencias.data || correcaoPendencias.isError} onClick={() => correcaoPendencias.data && baixarCorrecaoPendencias(correcaoPendencias.data)}><Download className="h-3.5 w-3.5" aria-hidden="true" />Baixar as 194 corrigidas (Excel)</Button>
      </div>
    </Panel>
    {consulta.isLoading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-28" />)}</div> : consulta.isError ? <Panel><ErrorState titulo="Não foi possível carregar o relatório" descricao="Verifique a conexão e tente novamente." onRetry={() => void consulta.refetch()} /></Panel> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard titulo="Protocolados na semana" valor={dados?.totalProtocolados ?? 0} tom="success" />
        <KpiCard titulo="Iniciais protocoladas na semana" valor={dados?.totalIniciais ?? 0} />
        <KpiCard titulo="Total entregue na semana" valor={dados?.totalEntregue ?? 0} tom="default" />
        <KpiCard titulo="Sem entrega na semana" valor={dados?.advogadosSemEntrega ?? 0} tom={(dados?.advogadosSemEntrega ?? 0) > 0 ? "urgent" : "default"} />
      </div>
      <Panel>
        <PanelHeader titulo="Precisa de atenção" descricao="Advogados com trabalho em aberto e nenhuma entrega nesta semana." />
        <div className="p-5">{linhasAtencao.length > 0 ? <ul className="divide-y divide-border">{linhasAtencao.map((linha) => <li key={linha.advogado_id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
          <Link to="/esteira" onClick={() => setFiltroEsteira({ responsavelId: linha.advogado_id, urgencia: "todos" })} className="text-sm font-medium text-info hover:underline">{linha.nome_completo}</Link>
          <span className="text-xs text-muted-foreground">{linha.abertos} prazos e {linha.iniciais_abertas} iniciais em aberto</span>
          {linha.iniciais_abertas > 0 ? <Link to="/iniciais" onClick={() => setFiltroIniciais({ responsavelId: linha.advogado_id, status: "todas" })} className="text-xs font-medium text-info hover:underline">Ver iniciais</Link> : null}
        </li>)}</ul> : <Alert severidade="success" titulo="Tudo em dia">Todos os advogados com trabalho em aberto entregaram algo nesta semana.</Alert>}</div>
      </Panel>
      <Panel>
        <PanelHeader titulo="Produção por advogado" descricao="Ordenado pelo total entregue na semana." />
        {dados?.totalEntregue === 0 ? <EmptyState titulo="Nenhuma produção registrada nesta semana." descricao="Nenhum prazo nem inicial foi protocolado no período." /> : <TableWrap><Table><TableHead><TableRow><TableHeaderCell>Advogado</TableHeaderCell><TableHeaderCell>Protocolados na semana</TableHeaderCell><TableHeaderCell>Iniciais na semana</TableHeaderCell><TableHeaderCell>Total</TableHeaderCell><TableHeaderCell>Em aberto</TableHeaderCell><TableHeaderCell>Iniciais em aberto</TableHeaderCell><TableHeaderCell>Semana anterior</TableHeaderCell><TableHeaderCell>Variação</TableHeaderCell></TableRow></TableHead><TableBody>{dados?.linhas.map((linha) => <TableRow key={linha.advogado_id} data-testid={`relatorio-linha-${linha.advogado_id}`}>
          <TableCell className="font-medium"><div className="flex items-center gap-1"><Link to="/esteira" onClick={() => setFiltroEsteira({ responsavelId: linha.advogado_id, urgencia: "todos" })} className="text-info hover:underline">{linha.nome_completo}</Link><Button variant="ghost" size="sm" aria-label={`Abrir resumo de ${linha.nome_completo}`} title={`Abrir resumo de ${linha.nome_completo}`} onClick={() => setResumo({ advogadoId: linha.advogado_id })}><Copy className="h-3.5 w-3.5" aria-hidden="true" /></Button></div></TableCell>
          <TableCell>{linha.protocolados}</TableCell><TableCell>{linha.iniciais}</TableCell><TableCell>{linha.protocolados + linha.iniciais}</TableCell><TableCell>{linha.abertos}</TableCell><TableCell>{linha.iniciais_abertas}</TableCell><TableCell>{linha.anterior}</TableCell><TableCell className={linha.variacao > 0 ? "font-semibold text-success" : linha.variacao < 0 ? "font-semibold text-danger" : "text-muted-foreground"}>{variacaoTexto(linha.variacao)}</TableCell>
        </TableRow>)}</TableBody></Table></TableWrap>}
      </Panel>
    </>}
    <ResumoProducaoModal open={Boolean(resumo)} onClose={() => setResumo(null)} periodo={rotuloSemana(semana)} linhas={dados?.linhas ?? []} advogadoId={resumo?.advogadoId ?? null} />
  </div>;
}
