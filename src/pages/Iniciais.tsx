import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button, Badge, EmptyState, ErrorState, FormField, Input, PageHeading, Panel, PanelHeader, Select, SegmentedControl, Skeleton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrap } from "@/components/kit";
import { InicialPanel, ListaIniciais } from "@/components/iniciais";
import { useAdvogadosVisiveis, useEsteira, useIniciais, useReordenarIniciais, useUsuarioAtual, useValorDebounced } from "@/hooks";
import { CORES_INICIAL, ROTULOS_STATUS_INICIAL, ROTULOS_TIPO_INICIAL } from "@/lib/iniciais";
import { formatarData } from "@/lib/format";
import { exibirNumeroProcesso } from "@/lib/numeracao";
import { useUiStore } from "@/store";
import type { CorCaixinha, ID, Inicial } from "@/types";

const LIMITE = 100;

const ROTULOS_ETAPA: Record<string, string> = {
  fila: "Fila de trabalho",
  redacao: "Em redação",
  revisao: "Em revisão",
  pronto_protocolo: "Pronto para protocolo",
  concluido: "Protocolado",
};

export default function Iniciais() {
  const usuario = useUsuarioAtual();
  const filtro = useUiStore((state) => state.filtroIniciais);
  const setFiltro = useUiStore((state) => state.setFiltroIniciais);
  const aba = useUiStore((state) => state.abaIniciais);
  const setAba = useUiStore((state) => state.setAbaIniciais);
  const iniciada = useUiStore((state) => state.iniciaisIniciada);
  const marcarIniciada = useUiStore((state) => state.marcarIniciaisIniciada);
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();
  const { data: advogados = [] } = useAdvogadosVisiveis();
  const busca = useValorDebounced(filtro.busca);
  const [ordemPendente, setOrdemPendente] = useState<ID[] | null>(null);

  useEffect(() => {
    if (iniciada || !usuario) return;
    if (usuario.perfil === "advogado" && filtro.responsavelId === null) setFiltro({ responsavelId: usuario.id });
    marcarIniciada();
  }, [iniciada, usuario?.id, usuario?.perfil, filtro.responsavelId, setFiltro, marcarIniciada]);

  const consulta = useMemo(() => ({ responsavelId: filtro.responsavelId, status: aba === "tudo" ? "pendente" as const : filtro.status, busca: aba === "tudo" ? "" : busca, limite: LIMITE }), [filtro.responsavelId, filtro.status, busca, aba]);
  const iniciais = useIniciais(consulta);
  const reordenar = useReordenarIniciais();
  const prazos = useEsteira({ responsavelId: filtro.responsavelId });
  const nomes = useMemo(() => new Map(advogados.map((item) => [item.id, item.nome_completo])), [advogados]);
  const listaIniciais = useMemo(() => {
    const itens = iniciais.data ?? [];
    if (!ordemPendente) return itens;
    const porId = new Map(itens.map((item) => [item.id, item]));
    return [...ordemPendente.map((itemId) => porId.get(itemId)).filter((item): item is Inicial => Boolean(item)), ...itens.filter((item) => !ordemPendente.includes(item.id))];
  }, [iniciais.data, ordemPendente]);

  useEffect(() => {
    setOrdemPendente(null);
  }, [iniciais.data]);

  async function salvarOrdem(ids: ID[]) {
    setOrdemPendente(ids);
    try {
      await reordenar.mutateAsync(ids);
      toast.success("Ordem das iniciais atualizada.");
    } catch (falha) {
      setOrdemPendente(null);
      toast.error(falha instanceof Error ? falha.message : "Não foi possível atualizar a ordem das iniciais.");
    }
  }
  const linhasMisturadas = useMemo(() => {
    const abertas = iniciais.data ?? [];
    const tarefas = (prazos.data?.colunas.flatMap((coluna) => coluna.tarefas) ?? []).filter((tarefa) => tarefa.etapa_kanban !== "concluido" && !tarefa.arquivado_em);
    return [
      ...abertas.map((inicial) => ({ id: inicial.id, cor: inicial.cor, data: inicial.data_fatal, origem: "Inicial" as const, clienteProcesso: `${inicial.cliente}${inicial.numero_processo ? ` · ${exibirNumeroProcesso(inicial.numero_processo, inicial.tipo_numeracao)}` : ""}`, tipo: inicial.tipo === "outro" ? inicial.tipo_outro || "Outro" : ROTULOS_TIPO_INICIAL[inicial.tipo], responsavel: nomes.get(inicial.responsavel_id) ?? "—", situacao: ROTULOS_STATUS_INICIAL.pendente })),
            ...tarefas.map((tarefa) => ({ id: tarefa.id, cor: tarefa.cor, data: tarefa.data_fatal, origem: "Prazo" as const, clienteProcesso: `${tarefa.cliente || "—"} · ${exibirNumeroProcesso(tarefa.numero_processo, tarefa.tipo_numeracao)}`, tipo: tarefa.tipo_peca, responsavel: nomes.get(tarefa.advogado_id) ?? "—", situacao: ROTULOS_ETAPA[tarefa.etapa_kanban] ?? tarefa.etapa_kanban })),
    ].sort((a, b) => (a.data ?? "9999-12-31").localeCompare(b.data ?? "9999-12-31"));
  }, [iniciais.data, prazos.data, nomes]);
  const painelNovo = location.pathname === "/iniciais/nova";
  const painelEditar = Boolean(id);

  const nomeResponsavel = (inicial: Inicial) => nomes.get(inicial.responsavel_id) ?? "—";
  return <div className="space-y-6">
    <PageHeading eyebrow="Iniciais e defesas" titulo="Iniciais" descricao="Acompanhe petições iniciais, defesas e recursos, com atribuição direta e controle do protocolo." acoes={<Button variant="primary" onClick={() => navigate("/iniciais/nova")}>Nova inicial</Button>} />
    <SegmentedControl valor={aba} opcoes={[{ valor: "iniciais", rotulo: "Iniciais" }, { valor: "tudo", rotulo: "Junto com os prazos" }]} onChange={(valor) => setAba(valor === "tudo" ? "tudo" : "iniciais")} ariaLabel="Visão de iniciais e prazos" />
    <Panel>
      <PanelHeader titulo="Filtros" />
      <div className="grid gap-4 p-5 md:grid-cols-3">
        <FormField label="Responsável" htmlFor="iniciais-responsavel"><Select id="iniciais-responsavel" value={filtro.responsavelId ?? ""} onChange={(e) => setFiltro({ responsavelId: e.target.value || null })}><option value="">Todos</option>{advogados.map((advogado) => <option key={advogado.id} value={advogado.id}>{advogado.nome_completo}</option>)}</Select></FormField>
        {aba === "iniciais" ? <>
          <FormField label="Status" htmlFor="iniciais-status"><Select id="iniciais-status" value={filtro.status} onChange={(e) => setFiltro({ status: e.target.value as typeof filtro.status })}><option value="todas">Todas</option><option value="pendente">Pendente para ser feita</option><option value="protocolada">Protocolada</option></Select></FormField>
          <FormField label="Cliente ou número do processo" htmlFor="iniciais-busca"><Input id="iniciais-busca" value={filtro.busca} onChange={(e) => setFiltro({ busca: e.target.value })} placeholder="Buscar cliente ou processo" /></FormField>
        </> : <p className="self-end text-[11px] text-muted-foreground">Esta visão reúne as iniciais e os prazos que ainda estão em aberto para o responsável selecionado.</p>}
      </div>
    </Panel>
    {aba === "iniciais" ? <Panel>
      <PanelHeader titulo="Iniciais cadastradas" descricao="A ordem é definida por quem arrasta; sem ordem manual, valem os prazos fatais mais próximos." />
      {iniciais.isLoading ? <div className="space-y-2 p-5">{[1, 2, 3].map((n) => <Skeleton key={n} className="h-12" />)}</div> : iniciais.isError ? <ErrorState titulo="Não foi possível carregar as iniciais." onRetry={() => void iniciais.refetch()} /> : (listaIniciais.length === 0) ? <EmptyState titulo="Nenhuma inicial neste recorte" descricao="Cadastre uma nova peça ou ajuste os filtros." acao={<Button variant="primary" onClick={() => navigate("/iniciais/nova")}>Nova inicial</Button>} /> : <>
        <ListaIniciais iniciais={listaIniciais} nomeResponsavel={nomeResponsavel} onReordenar={(ids) => void salvarOrdem(ids)} reordenando={reordenar.isPending} />
        {listaIniciais.length === LIMITE ? <p className="px-5 py-3 text-[10px] text-muted-foreground">Exibindo até {LIMITE} iniciais. Refine os filtros para localizar outros registros.</p> : null}
      </>}
    </Panel> : <Panel>
      <PanelHeader titulo="Trabalho em aberto" descricao="Iniciais pendentes e prazos ainda não concluídos nem arquivados." />
      {iniciais.isLoading || prazos.isLoading ? <div className="space-y-2 p-5">{[1, 2, 3].map((n) => <Skeleton key={n} className="h-12" />)}</div> : iniciais.isError || prazos.isError ? <ErrorState titulo="Não foi possível carregar o trabalho em aberto." onRetry={() => { void iniciais.refetch(); void prazos.refetch(); }} /> : linhasMisturadas.length === 0 ? <EmptyState titulo="Nenhum trabalho em aberto" descricao="Não há iniciais pendentes ou prazos em andamento para este responsável." /> : <TableWrap><Table><TableHead><TableRow><TableHeaderCell>Origem</TableHeaderCell><TableHeaderCell>Cliente / Processo</TableHeaderCell><TableHeaderCell>Tipo da peça</TableHeaderCell><TableHeaderCell>Responsável</TableHeaderCell><TableHeaderCell>Prazo</TableHeaderCell><TableHeaderCell>Situação</TableHeaderCell></TableRow></TableHead><TableBody>{linhasMisturadas.map((linha) => <TableRow key={`${linha.origem}-${linha.id}`}><TableCell><Badge variant={linha.origem === "Inicial" ? "info" : "neutral"}>{linha.origem}</Badge></TableCell><TableCell><div className="flex items-center gap-2">{linha.cor ? <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${CORES_INICIAL[linha.cor as CorCaixinha]}`} /> : null}{linha.clienteProcesso}</div></TableCell><TableCell>{linha.tipo}</TableCell><TableCell>{linha.responsavel}</TableCell><TableCell>{formatarData(linha.data)}</TableCell><TableCell>{linha.situacao}</TableCell></TableRow>)}</TableBody></Table></TableWrap>}
    </Panel>}
    <InicialPanel inicialId={painelEditar ? id ?? null : null} criarAberto={painelNovo} onClose={() => navigate("/iniciais")} />
  </div>;
}
