import { useQuery } from "@tanstack/react-query";
import { correcaoPendenciasService } from "@/services/correcaoPendenciasService";

// TEMPORÁRIO: consulta a lista corrigida para o botão de conferência dos relatórios.
export function useCorrecaoPendencias() {
  return useQuery({
    queryKey: ["correcao-pendencias-criadas"],
    queryFn: () => correcaoPendenciasService.listar(),
  });
}
