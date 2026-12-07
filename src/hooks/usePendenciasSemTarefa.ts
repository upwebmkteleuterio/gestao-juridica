import { useQuery } from "@tanstack/react-query";
import { pendenciasSemTarefaService } from "@/services/pendenciasSemTarefaService";

export function usePendenciasSemTarefa() {
  return useQuery({
    queryKey: ["pendencias-sem-tarefa"],
    queryFn: () => pendenciasSemTarefaService.listar(),
  });
}
