import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge, Button, EmptyState, ErrorState, FormField, KpiCard, PageHeading, Panel, SegmentedControl, Select, Skeleton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrap } from "@/components/kit";
import { PainelAdvogadoSala } from "@/components/meu-escritorio/PainelAdvogadoSala";
import { ResumoProducaoModal } from "@/components/relatorios";
import { useSalaAoVivo, useSalaEscritorio } from "@/hooks";
import { obterSemana, proximaSemana, rotuloSemana, semanaAnterior } from "@/lib/semana";
import { useUiStore } from "@/store";
import type { AdvogadoDaSala, LinhaProducaoSemanal } from "@/types";
import { useQueryClient } from "@tanstack/react-query";

const Sala3D = lazy(() => import("@/components/meu-escritorio/Sala3D"));
type VisaoSala = "sala" | "lista";

function variacaoTexto(valor: number) {
  return valor > 0 ? `+${valor}` : valor < 0 ? `−${Math.abs(valor)}` : "0";
}

export default function MeuEscritorio() {
  const [semana, setSemana] = useState(() => obterSemana(new Date()));
  const [visao, setVisao] = useState<VisaoSala>("sala");
  const [ordem, setOrdem] = useState<"az" | "za" | "maior" | "menor">("az");
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [resumo, setResumo] = useState<{ advogadoId: string } | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const anterior = semanaAnterior(semana);
  const atual = obterSemana(new Date());
  const seguinte = proximaSemana(semana);
  const consulta = useMemo(() => ({ inicio: semana.inicio, fim: semana.fim, inicioAnterior: anterior.inicio, fimAnterior: anterior.fim }), [semana, anterior.inicio, anterior.fim]);
  const sala = useSalaEscritorio(consulta);
  const queryClient = useQueryClient();
  const timerRealtime = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setFiltroEsteira = useUiStore((estado) => estado.setFiltroEsteira);
  const marcarEsteiraIniciada = useUiStore((estado) => estado.marcarEsteiraIniciada);
  const navigate = useNavigate();

  const aoMudarRealtime = useCallback(() => {
    if (timerRealtime.current) clearTimeout(timerRealtime.current);
    timerRealtime.current = setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: ["meu-escritorio", "sala"] });
    }, 1_500);
  }, [queryClient]);
  useSalaAoVivo(aoMudarRealtime);

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1_000);
    return () => window.clearInterval(intervalo);
  }, []);
  useEffect(() => () => {
    if (timerRealtime.current) clearTimeout(timerRealtime.current);
  }, []);

  function abrirEsteira(id: string) {
    setFiltroEsteira({ responsavelId: id, urgencia: "todos" });
    marcarEsteiraIniciada();
    navigate("/esteira");
  }

  function abrirEquipe(id: string) {
    navigate(`/equipe/advogado/${id}`);
  }

  const dados = sala.data;
  const ordenados = useMemo(() => {
    const advogados = [...(dados?.advogados ?? [])];
    return advogados.sort((a, b) => {
      if (ordem === "az") return a.nome_completo.localeCompare(b.nome_completo, "pt-BR");
      if (ordem === "za") return b.nome_completo.localeCompare(a.nome_completo, "pt-BR");
      if (ordem === "maior") return b.entregues_semana - a.entregues_semana || a.nome_completo.localeCompare(b.nome_completo, "pt-BR");
      return a.entregues_semana - b.entregues_semana || a.nome_completo.localeCompare(b.nome_completo, "pt-BR");
    });
  }, [dados?.advogados, ordem]);
  const linhasResumo = useMemo<LinhaProducaoSemanal[]>(() => ordenados.map((a) => ({
    advogado_id: a.id,
    nome_completo: a.nome_completo,
    perfil: a.perfil,
    abertos: a.em_aberto,
    protocolados: a.protocolados,
    com_comprovante: 0,
    iniciais_abertas: a.iniciais_abertas,
    iniciais: a.iniciais,
    anterior: a.entregues_anterior,
    variacao: a.variacao,
  })), [ordenados]);
  const selecionado = dados?.advogados.find((advogado) => advogado.id === selecionadoId) ?? null;
  const segundosAtualizacao = sala.dataUpdatedAt ? Math.max(0, Math.floor((agora - sala.dataUpdatedAt) / 1_000)) : 0;
  const conteudoTabela = (advogado: AdvogadoDaSala) => <>
    <TableCell className="font-medium">{advogado.nome_completo}</TableCell>
    <TableCell>{advogado.em_aberto}</TableCell>
    <TableCell className={advogado.vencidos > 0 ? "font-semibold text-danger" : ""}>{advogado.vencidos}</TableCell>
    <TableCell>{advogado.entregues_semana}</TableCell>
    <TableCell>{advogado.entregues_anterior}</TableCell>
    <TableCell className={advogado.variacao > 0 ? "font-semibold text-success" : advogado.variacao < 0 ? "font-semibold text-danger" : "text-muted-foreground"}>{variacaoTexto(advogado.variacao)}</TableCell>
    <TableCell>{advogado.iniciais_abertas}</TableCell>
  </>;

  return <div className="space-y-6">
    <PageHeading eyebrow="Meu escritório · Visão do gestor" titulo="Meu escritório" descricao="Sala 3D com a carga e a produção de cada advogado. Clique em uma pessoa para ver os números e agir." />
    <Panel className="flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" /><span>Semana de {rotuloSemana(semana)}</span>{semana.inicio === atual.inicio ? <Badge variant="info">Semana em andamento</Badge> : null}</div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setSemana(semanaAnterior(semana))} aria-label="Semana anterior"><ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />Semana anterior</Button>
        <Button variant="secondary" disabled={semana.inicio === atual.inicio} onClick={() => setSemana(atual)}>Semana atual</Button>
        <Button variant="secondary" disabled={seguinte.inicio.slice(0, 10) > atual.inicio.slice(0, 10)} onClick={() => setSemana(seguinte)} aria-label="Semana seguinte">Semana seguinte<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></Button>
        <Badge variant="success"><span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-success" />Ao vivo</Badge>
        <span className="text-[10px] text-muted-foreground">atualizado há {segundosAtualizacao}s</span>
      </div>
    </Panel>

    {sala.isLoading && !dados ? <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-28" />)}</div><Skeleton className="h-[620px]" /></div> : sala.isError && !dados ? <Panel><ErrorState titulo="Não foi possível carregar a sala" descricao="Verifique a conexão e tente novamente." onRetry={() => void sala.refetch()} /></Panel> : dados ? <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard titulo="Em aberto" valor={dados.totais.em_aberto} />
        <KpiCard titulo="Vencidos" valor={dados.totais.vencidos} tom={dados.totais.vencidos > 0 ? "urgent" : "default"} />
        <KpiCard titulo="Entregues na semana" valor={dados.totais.entregues_semana} tom="success" />
        <KpiCard titulo="Sem entrega na semana" valor={dados.totais.sem_entrega} tom={dados.totais.sem_entrega > 0 ? "urgent" : "default"} />
      </div>
      {dados.advogados.length === 0 ? <Panel><EmptyState titulo="Nenhum advogado para exibir" descricao="A equipe não tem advogados visíveis ou com carga e produção no período." /></Panel> : <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl valor={visao} opcoes={[{ valor: "sala", rotulo: "Sala 3D" }, { valor: "lista", rotulo: "Lista" }]} onChange={(valor) => setVisao(valor as VisaoSala)} ariaLabel="Visão do escritório" />
          <div className="w-52">
            <FormField label="Ordenar por" htmlFor="sala-ordem">
              <Select id="sala-ordem" value={ordem} onChange={(evento) => setOrdem(evento.target.value as typeof ordem)}>
                <option value="az">A-Z</option>
                <option value="za">Z-A</option>
                <option value="maior">Maior produtividade</option>
                <option value="menor">Menor produtividade</option>
              </Select>
            </FormField>
          </div>
        </div>
        {visao === "sala" ? <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted-foreground" aria-label="Legenda das bandejas">
            <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-[3px] bg-[#719ab6]" aria-hidden="true" />Em aberto</span>
            <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-[3px] bg-[#d7ab52]" aria-hidden="true" />Entregues nesta semana</span>
            <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-[3px] bg-[#9d98b4]" aria-hidden="true" />Semana anterior</span>
            <small className="basis-full text-[10px]">Arraste para girar · Role para aproximar · Clique em uma pessoa para ver o resumo da semana</small>
          </div>
          <Suspense fallback={<Skeleton className="h-[620px]" />}><Sala3D advogados={ordenados} selecionadoId={resumo?.advogadoId ?? selecionadoId} onSelecionar={(advogado) => setResumo({ advogadoId: advogado.id })} onFalha={() => setVisao("lista")} /></Suspense>
        </> : <Panel><TableWrap><Table><TableHead><TableRow><TableHeaderCell>Advogado</TableHeaderCell><TableHeaderCell>Em aberto</TableHeaderCell><TableHeaderCell>Vencidos</TableHeaderCell><TableHeaderCell>Entregues na semana</TableHeaderCell><TableHeaderCell>Semana anterior</TableHeaderCell><TableHeaderCell>Variação</TableHeaderCell><TableHeaderCell>Iniciais em aberto</TableHeaderCell></TableRow></TableHead><TableBody>{ordenados.map((advogado) => <TableRow key={advogado.id} data-testid={`sala-linha-${advogado.id}`} onClick={() => setSelecionadoId(advogado.id)} onKeyDown={(evento) => { if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); setSelecionadoId(advogado.id); } }} tabIndex={0} className="cursor-pointer">{conteudoTabela(advogado)}</TableRow>)}</TableBody></Table></TableWrap></Panel>}
      </>}
    </> : null}
    <PainelAdvogadoSala advogado={selecionado} onClose={() => setSelecionadoId(null)} onAbrirEsteira={abrirEsteira} onAbrirEquipe={abrirEquipe} />
    <ResumoProducaoModal open={Boolean(resumo)} onClose={() => setResumo(null)} periodo={rotuloSemana(semana)} linhas={linhasResumo} advogadoId={resumo?.advogadoId ?? null} />
  </div>;
}
