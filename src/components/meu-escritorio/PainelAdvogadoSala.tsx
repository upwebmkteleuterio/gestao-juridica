import { Badge, Button, SlidePanel } from "@/components/kit";
import type { AdvogadoDaSala } from "@/types";

interface PainelAdvogadoSalaProps {
  advogado: AdvogadoDaSala | null;
  onClose: () => void;
  onAbrirEsteira: (id: string) => void;
  onAbrirEquipe: (id: string) => void;
}

export function PainelAdvogadoSala({ advogado, onClose, onAbrirEsteira, onAbrirEquipe }: PainelAdvogadoSalaProps) {
  return <SlidePanel open={Boolean(advogado)} onClose={onClose} titulo={advogado?.nome_completo ?? "Advogado"} eyebrow="Visão individual" badge={advogado && !advogado.ativo_distribuicao ? <Badge variant="warning">Fora da distribuição</Badge> : undefined}>
    {advogado ? <div data-testid="painel-advogado-sala" className="space-y-6">
      <div>
        <p className="text-sm font-semibold">{advogado.cargo || (advogado.perfil === "admin" ? "Administrador" : "Advogado")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{advogado.perfil === "admin" ? "Perfil administrador" : "Perfil advogado"}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        {[
          ["Em aberto", advogado.em_aberto],
          ["Vencidos", advogado.vencidos],
          ["Críticos 48h", advogado.criticos],
          ["Entregues na semana", advogado.entregues_semana],
          ["Semana anterior", advogado.entregues_anterior],
          ["Variação", advogado.variacao > 0 ? `+${advogado.variacao}` : String(advogado.variacao)],
          ["Iniciais em aberto", advogado.iniciais_abertas],
        ].map(([rotulo, valor]) => <div key={rotulo} className="rounded-sm border border-border p-3">
          <dt className="text-[10px] text-muted-foreground">{rotulo}</dt>
          <dd className="mt-1 text-lg font-semibold">{valor}</dd>
        </div>)}
      </dl>
      <div className="space-y-2 border-t border-border pt-4">
        <Button className="w-full" onClick={() => onAbrirEsteira(advogado.id)}>Abrir a esteira deste advogado</Button>
        <Button variant="secondary" className="w-full" onClick={() => onAbrirEquipe(advogado.id)}>Ver ficha na Equipe</Button>
      </div>
    </div> : null}
  </SlidePanel>;
}
