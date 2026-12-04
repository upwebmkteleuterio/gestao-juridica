import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { meuEscritorioService } from "@/services";

export interface ConsultaSalaEscritorio {
  inicio: string;
  fim: string;
  inicioAnterior: string;
  fimAnterior: string;
}

export const meuEscritorioKeys = {
  sala: (consulta: ConsultaSalaEscritorio) => ["meu-escritorio", "sala", consulta] as const,
};

export function useSalaEscritorio(consulta: ConsultaSalaEscritorio) {
  return useQuery({
    queryKey: meuEscritorioKeys.sala(consulta),
    queryFn: () => meuEscritorioService.obterSala(consulta),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
}

export function useSalaAoVivo(aoMudar: () => void) {
  const callbackRef = useRef(aoMudar);
  useEffect(() => {
    callbackRef.current = aoMudar;
  }, [aoMudar]);

  useEffect(() => {
    const canal = supabase
      .channel("sala-escritorio")
      .on("postgres_changes", { event: "*", schema: "public", table: "tarefas_prazos" }, () => callbackRef.current())
      .on("postgres_changes", { event: "*", schema: "public", table: "iniciais" }, () => callbackRef.current())
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, []);
}
