import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Alert, Button, FormField, Input, ListaAnexos, Select, SlidePanel, Textarea } from "@/components/kit";
import { useAdvogadosVisiveis, useAnexos, useAtualizarInicial, useCriarInicial, useInicial, useUsuarioAtual } from "@/hooks";
import { CORES_INICIAL, OPCOES_TIPO_INICIAL, ROTULOS_STATUS_INICIAL, TONS_COR_INICIAL } from "@/lib/iniciais";
import { TIPOS_NUMERACAO } from "@/lib/numeracao";
import type { InicialInput, StatusInicial, TipoNumeracao } from "@/types";

const MENSAGEM_PROTOCOLO = "Anexe o protocolo antes de marcar a inicial como protocolada.";
const VAZIO: InicialInput = { cliente: "", tipo: "inicial", tipo_outro: "", assunto: "", responsavel_id: "", numero_processo: "", tipo_numeracao: "cnj", data_fatal: "", observacoes: "", cor: null };

export function InicialPanel({ inicialId, criarAberto, onClose }: { inicialId: string | null; criarAberto: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const usuario = useUsuarioAtual();
  const detalhe = useInicial(inicialId ?? undefined);
  const { data: advogados = [] } = useAdvogadosVisiveis();
  const criar = useCriarInicial();
  const atualizar = useAtualizarInicial();
  const inicial = detalhe.data;
  const [form, setForm] = useState<InicialInput>(VAZIO);
  const [status, setStatus] = useState<StatusInicial>("pendente");
  const [erro, setErro] = useState("");
  const vinculo = useMemo(() => inicialId ? { inicial_id: inicialId } : null, [inicialId]);
  const protocolos = useAnexos(vinculo, "protocolo");
  const peticoes = useAnexos(vinculo, "peticao");
  const profissionais = useMemo(() => {
    const elegiveis = advogados.filter((advogado) => advogado.faz_iniciais);
    return elegiveis.length ? elegiveis : advogados;
  }, [advogados]);
  const carregando = criar.isPending || atualizar.isPending;

  useEffect(() => {
    setErro("");
    if (inicial) {
      setForm({ cliente: inicial.cliente, tipo: inicial.tipo, tipo_outro: inicial.tipo_outro ?? "", assunto: inicial.assunto ?? "", responsavel_id: inicial.responsavel_id, numero_processo: inicial.numero_processo ?? "", tipo_numeracao: inicial.tipo_numeracao, data_fatal: inicial.data_fatal ?? "", observacoes: inicial.observacoes ?? "", cor: inicial.cor });
      setStatus(inicial.status);
    } else if (criarAberto) {
      setForm({ ...VAZIO, responsavel_id: usuario?.perfil === "advogado" ? usuario.id : "" });
      setStatus("pendente");
    }
  }, [inicial, criarAberto, usuario?.id, usuario?.perfil]);

  function campo<K extends keyof InicialInput>(nome: K, valor: InicialInput[K]) {
    setForm((atual) => ({ ...atual, [nome]: valor }));
    setErro("");
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!form.cliente.trim()) { setErro("Informe o cliente."); return; }
    if (!form.responsavel_id) { setErro("Selecione o responsável."); return; }
    if (form.tipo === "outro" && !form.tipo_outro?.trim()) { setErro("Informe qual é o tipo da peça."); return; }
    if (inicialId && status === "protocolada" && (protocolos.isLoading || !(protocolos.data?.length))) { setErro(MENSAGEM_PROTOCOLO); return; }
    const input: InicialInput = { ...form, cliente: form.cliente.trim(), tipo_outro: form.tipo === "outro" ? form.tipo_outro?.trim() || null : null, assunto: form.assunto?.trim() || null, numero_processo: form.numero_processo?.trim() || null, data_fatal: form.data_fatal || null, observacoes: form.observacoes?.trim() || null };
    try {
      if (!inicialId) {
        const criada = await criar.mutateAsync({ input, criadoPor: usuario?.id ?? null });
        toast.success("Inicial cadastrada.");
        navigate(`/iniciais/${criada.id}`);
      } else {
        await atualizar.mutateAsync({ id: inicialId, input: { ...input, status } });
        toast.success("Inicial atualizada.");
        setErro("");
      }
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível salvar a inicial.");
    }
  }

  const aberta = criarAberto || Boolean(inicialId);
  return <SlidePanel open={aberta} onClose={onClose} eyebrow="Iniciais e defesas" titulo={inicial ? inicial.cliente : inicialId ? "Carregando inicial…" : "Nova inicial"} footer={aberta ? <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose} disabled={carregando}>Cancelar</Button><Button form="inicial-form" type="submit" variant="primary" loading={carregando} disabled={Boolean(inicialId && (detalhe.isLoading || protocolos.isLoading))}>Salvar inicial</Button></div> : null}>
    {inicialId && (detalhe.isLoading || peticoes.isLoading) ? <div className="text-sm text-muted-foreground">Carregando dados da inicial…</div> : inicialId && (!inicial || detalhe.isError) ? <Alert severidade="danger" titulo="Não foi possível carregar a inicial." /> : <form id="inicial-form" className="space-y-4" onSubmit={salvar}>
      {erro ? <p role="alert" className="rounded-sm border border-danger/30 bg-danger-bg p-3 text-[11px] text-danger">{erro}</p> : null}
      <FormField label="Cliente" htmlFor="inicial-cliente" required><Input id="inicial-cliente" value={form.cliente} onChange={(e) => campo("cliente", e.target.value)} /></FormField>
      <FormField label="Tipo da peça" htmlFor="inicial-tipo" required><Select id="inicial-tipo" value={form.tipo} onChange={(e) => campo("tipo", e.target.value as InicialInput["tipo"])}>{OPCOES_TIPO_INICIAL.map((item) => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}</Select></FormField>
      {form.tipo === "outro" ? <FormField label="Qual tipo?" htmlFor="inicial-tipo-outro" required><Input id="inicial-tipo-outro" value={form.tipo_outro ?? ""} onChange={(e) => campo("tipo_outro", e.target.value)} /></FormField> : null}
      <FormField label="Assunto/área" htmlFor="inicial-assunto"><Input id="inicial-assunto" placeholder="Ex.: trabalhista, cível, previdenciário" value={form.assunto ?? ""} onChange={(e) => campo("assunto", e.target.value)} /></FormField>
      <FormField label="Responsável" htmlFor="inicial-responsavel" required><Select id="inicial-responsavel" value={form.responsavel_id} onChange={(e) => campo("responsavel_id", e.target.value)}><option value="">Selecione</option>{profissionais.map((advogado) => <option key={advogado.id} value={advogado.id}>{advogado.nome_completo}</option>)}</Select></FormField>
      <FormField label="Número do processo" htmlFor="inicial-numero"><Input id="inicial-numero" value={form.numero_processo ?? ""} onChange={(e) => campo("numero_processo", e.target.value)} /></FormField>
      {form.numero_processo?.trim() ? <FormField label="Tipo de numeração" htmlFor="inicial-numeracao"><Select id="inicial-numeracao" value={form.tipo_numeracao} onChange={(e) => campo("tipo_numeracao", e.target.value as TipoNumeracao)}>{TIPOS_NUMERACAO.map((item) => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}</Select></FormField> : null}
      <FormField label="Prazo fatal" htmlFor="inicial-prazo"><Input id="inicial-prazo" type="date" value={form.data_fatal ?? ""} onChange={(e) => campo("data_fatal", e.target.value)} /></FormField>
      <FormField label="Cor da inicial" hint="A cor aparece na lista, sem substituir o prazo.">
        <div className="flex flex-wrap items-center gap-2">
          {TONS_COR_INICIAL.map((tom) => <button key={tom} type="button" aria-label={`Cor ${tom}`} aria-pressed={form.cor === tom} onClick={() => campo("cor", form.cor === tom ? null : tom)} className={`h-7 w-7 rounded-full border-2 ${CORES_INICIAL[tom]} ${form.cor === tom ? "border-foreground ring-2 ring-info ring-offset-2" : "border-transparent"}`} />)}
          <Button type="button" variant="ghost" size="sm" onClick={() => campo("cor", null)}>Limpar cor</Button>
        </div>
      </FormField>
      <FormField label="Observações" htmlFor="inicial-observacoes"><Textarea id="inicial-observacoes" value={form.observacoes ?? ""} onChange={(e) => campo("observacoes", e.target.value)} /></FormField>
      {inicialId && inicial ? <>
        <FormField label="Status" htmlFor="inicial-status"><Select id="inicial-status" value={status} onChange={(e) => { setStatus(e.target.value as StatusInicial); setErro(""); }}>{(Object.entries(ROTULOS_STATUS_INICIAL) as [StatusInicial, string][]).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}</Select></FormField>
        <p className="text-[10px] text-muted-foreground">A peça só conta como concluída quando o protocolo estiver anexado.</p>
        <FormField label="Petição"><ListaAnexos vinculo={{ inicial_id: inicial.id }} categoria="peticao" rotulo="Petição" /></FormField>
        <FormField label="Protocolo"><ListaAnexos vinculo={{ inicial_id: inicial.id }} categoria="protocolo" rotulo="Protocolo" podeRemover={inicial.status !== "protocolada"} /></FormField>
      </> : <p className="rounded-sm border border-info/30 bg-info-bg p-3 text-[10px] text-muted-foreground">A petição e o protocolo poderão ser anexados depois de salvar a inicial.</p>}
    </form>}
  </SlidePanel>;
}
