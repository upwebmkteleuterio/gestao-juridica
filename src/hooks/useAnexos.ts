import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { anexosService } from "@/services";
import type { Anexo, AnexoVinculo } from "@/types";

export const anexosKey = (vinculo: AnexoVinculo, categoria?: "peticao" | "protocolo") => categoria ? ["anexos", vinculo, categoria] as const : ["anexos", vinculo] as const;

export function useAnexos(vinculo: AnexoVinculo | null, categoria?: "peticao" | "protocolo") {
  return useQuery({
    queryKey: vinculo ? anexosKey(vinculo, categoria) : ["anexos", "indefinido", categoria],
    queryFn: () => anexosService.listar(vinculo as AnexoVinculo, categoria),
    enabled: Boolean(vinculo),
  });
}

export function useCriarAnexo(vinculo: AnexoVinculo, categoria?: "peticao" | "protocolo") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ arquivo, enviadoPor }: { arquivo: File; enviadoPor: string | null }) => anexosService.criar(vinculo, arquivo, enviadoPor, categoria),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: anexosKey(vinculo, categoria) }),
  });
}

export function useRemoverAnexo(vinculo: AnexoVinculo, categoria?: "peticao" | "protocolo") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (anexo: Anexo) => anexosService.remover(anexo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: anexosKey(vinculo, categoria) }),
  });
}

export function useUrlAnexo() {
  return useMutation({ mutationFn: (caminho: string) => anexosService.obterUrl(caminho) });
}
