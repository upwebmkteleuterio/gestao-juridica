import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { iniciaisService } from "@/services";
import type { ConsultaIniciais, ID, InicialInput, StatusInicial } from "@/types";

export const iniciaisKeys = {
  all: ["iniciais"] as const,
  listas: ["iniciais", "lista"] as const,
  lista: (consulta: ConsultaIniciais) => ["iniciais", "lista", consulta] as const,
  detalhe: (id: ID) => ["iniciais", "detalhe", id] as const,
};

export function useIniciais(consulta: ConsultaIniciais) {
  return useQuery({ queryKey: iniciaisKeys.lista(consulta), queryFn: () => iniciaisService.listar(consulta), placeholderData: keepPreviousData });
}

export function useInicial(id?: ID) {
  return useQuery({ queryKey: iniciaisKeys.detalhe(id ?? ""), queryFn: () => iniciaisService.getById(id as ID), enabled: Boolean(id) });
}

export function useCriarInicial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, criadoPor }: { input: InicialInput; criadoPor: ID | null }) => iniciaisService.criar(input, criadoPor),
    onSuccess: (inicial) => {
      queryClient.setQueryData(iniciaisKeys.detalhe(inicial.id), inicial);
      void queryClient.invalidateQueries({ queryKey: iniciaisKeys.listas });
      void queryClient.invalidateQueries({ queryKey: ["relatorios"] });
    },
  });
}

export function useAtualizarInicial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: Partial<InicialInput> & { status?: StatusInicial } }) => iniciaisService.atualizar(id, input),
    onSuccess: (inicial) => {
      queryClient.setQueryData(iniciaisKeys.detalhe(inicial.id), inicial);
      void queryClient.invalidateQueries({ queryKey: iniciaisKeys.listas });
      void queryClient.invalidateQueries({ queryKey: ["relatorios"] });
    },
  });
}

export function useReordenarIniciais() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: ID[]) => iniciaisService.reordenar(ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: iniciaisKeys.listas }),
  });
}
