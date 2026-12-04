import { useState } from "react";
import { GripVertical } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrap } from "@/components/kit";
import { CORES_INICIAL, ROTULOS_STATUS_INICIAL, ROTULOS_TIPO_INICIAL } from "@/lib/iniciais";
import { formatarData } from "@/lib/format";
import { exibirNumeroProcesso } from "@/lib/numeracao";
import type { ID, Inicial } from "@/types";

interface ListaIniciaisProps {
  iniciais: Inicial[];
  nomeResponsavel: (inicial: Inicial) => string;
  onReordenar: (ids: ID[]) => void;
  reordenando?: boolean;
}

export function ListaIniciais({ iniciais, nomeResponsavel, onReordenar, reordenando = false }: ListaIniciaisProps) {
  const [idArrastado, setIdArrastado] = useState<ID | null>(null);
  const [indiceAlvo, setIndiceAlvo] = useState<number | null>(null);

  function limparArraste() {
    setIdArrastado(null);
    setIndiceAlvo(null);
  }

  function soltar(evento: React.DragEvent<HTMLTableRowElement>, indice: number) {
    evento.preventDefault();
    const id = evento.dataTransfer.getData("text/plain") || idArrastado;
    const origem = iniciais.findIndex((inicial) => inicial.id === id);
    if (origem >= 0) {
      const ids = iniciais.map((inicial) => inicial.id);
      const [movido] = ids.splice(origem, 1);
      const insercao = origem < indice ? indice - 1 : indice;
      ids.splice(Math.max(0, Math.min(insercao, ids.length)), 0, movido);
      if (ids.some((item, posicao) => item !== iniciais[posicao]?.id)) onReordenar(ids);
    }
    limparArraste();
  }

  return <TableWrap className={reordenando ? "opacity-75 transition-opacity" : "transition-opacity"}>
    <Table><TableHead><TableRow><TableHeaderCell className="w-10" aria-label="Reordenar" /><TableHeaderCell>Cliente</TableHeaderCell><TableHeaderCell>Tipo da peça</TableHeaderCell><TableHeaderCell>Responsável</TableHeaderCell><TableHeaderCell>Processo</TableHeaderCell><TableHeaderCell>Prazo</TableHeaderCell><TableHeaderCell>Status</TableHeaderCell></TableRow></TableHead>
      <TableBody>{iniciais.map((inicial, indice) => <TableRow key={inicial.id} data-testid={`iniciais-linha-${inicial.id}`} onDragOver={(evento) => { evento.preventDefault(); setIndiceAlvo(indice); }} onDrop={(evento) => soltar(evento, indice)} className={`${idArrastado === inicial.id ? "opacity-40" : ""} ${indiceAlvo === indice && idArrastado !== inicial.id ? "border-t-2 border-info" : ""}`}>
        <TableCell className="w-10 px-2"><button type="button" draggable aria-label={`Arrastar ${inicial.cliente} para reordenar`} title="Arraste para definir a ordem" data-testid={`iniciais-arrastar-${inicial.id}`} className="cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing" onDragStart={(evento) => { evento.dataTransfer.setData("text/plain", inicial.id); evento.dataTransfer.effectAllowed = "move"; setIdArrastado(inicial.id); }} onDragEnd={limparArraste}><GripVertical className="h-4 w-4" aria-hidden="true" /></button></TableCell>
        <TableCell><div className="flex items-center gap-2">{inicial.cor ? <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${CORES_INICIAL[inicial.cor]}`} title={`Cor ${inicial.cor}`} data-cor={inicial.cor} data-testid={`iniciais-cor-${inicial.id}`} /> : null}<Link className="font-semibold text-info hover:underline" to={`/iniciais/${inicial.id}`}>{inicial.cliente}</Link></div></TableCell>
        <TableCell>{inicial.tipo === "outro" ? inicial.tipo_outro || "Outro" : ROTULOS_TIPO_INICIAL[inicial.tipo]}</TableCell><TableCell>{nomeResponsavel(inicial)}</TableCell><TableCell>{inicial.numero_processo ? exibirNumeroProcesso(inicial.numero_processo, inicial.tipo_numeracao) : "—"}</TableCell><TableCell>{formatarData(inicial.data_fatal)}</TableCell><TableCell><Badge variant={inicial.status === "protocolada" ? "success" : "neutral"}>{ROTULOS_STATUS_INICIAL[inicial.status]}</Badge></TableCell>
      </TableRow>)}</TableBody>
    </Table>
  </TableWrap>;
}

export default ListaIniciais;
