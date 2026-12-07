import { supabase } from "@/integrations/supabase/client";
import type { PendenciaSemTarefa } from "@/types/pendenciaSemTarefa";
import { buscarTodasAsLinhas } from "./paginacao";

export const pendenciasSemTarefaService = {
  listar(): Promise<PendenciaSemTarefa[]> {
    return buscarTodasAsLinhas<PendenciaSemTarefa>((inicio, fim) =>
      supabase
        .rpc("pendencias_sem_tarefa")
        .order("intimacao_id", { ascending: true })
        .range(inicio, fim),
    );
  },
};
