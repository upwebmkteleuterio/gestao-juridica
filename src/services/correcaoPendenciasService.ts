import { supabase } from "@/integrations/supabase/client";
import type { PendenciaSemTarefa } from "@/types/pendenciaSemTarefa";
import { buscarTodasAsLinhas } from "./paginacao";

// TEMPORÁRIO: exporta a lista da correção de 07/12/2026 para conferência do gestor.
export const correcaoPendenciasService = {
  listar(): Promise<PendenciaSemTarefa[]> {
    return buscarTodasAsLinhas<PendenciaSemTarefa>((inicio, fim) =>
      supabase
        .rpc("correcao_pendencias_criadas")
        .order("intimacao_id", { ascending: true })
        .range(inicio, fim),
    );
  },
};
