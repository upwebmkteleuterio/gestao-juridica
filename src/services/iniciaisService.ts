import { supabase } from "@/integrations/supabase/client";
import type { ConsultaIniciais, ID, Inicial, InicialInput } from "@/types";
import { mensagemDeErro } from "./erros";

function erroInicial(error: { code?: string; message?: string }): Error {
  return new Error(error.code === "P0001" && error.message ? error.message : mensagemDeErro(error));
}

export const iniciaisService = {
  async listar(consulta: ConsultaIniciais): Promise<Inicial[]> {
    let query = supabase.from("iniciais").select("*");
    if (consulta.responsavelId) query = query.eq("responsavel_id", consulta.responsavelId);
    if (consulta.status && consulta.status !== "todas") query = query.eq("status", consulta.status);
    if (consulta.busca?.trim()) {
      const busca = consulta.busca.trim().replace(/[,%()\\*]/g, " ");
      query = query.or(`cliente.ilike.%${busca}%,numero_processo.ilike.%${busca}%`);
    }
    const { data, error } = await query.order("ordem_lista", { ascending: true, nullsFirst: false }).order("data_fatal", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(consulta.limite ?? 100);
    if (error) throw erroInicial(error);
    return (data ?? []) as Inicial[];
  },

  async reordenar(ids: ID[]): Promise<number> {
    const { data, error } = await supabase.rpc("reordenar_iniciais", { p_ids: ids });
    if (error) throw erroInicial(error);
    return data as number;
  },

  async getById(id: ID): Promise<Inicial | null> {
    const { data, error } = await supabase.from("iniciais").select("*").eq("id", id).maybeSingle();
    if (error) throw erroInicial(error);
    return data as Inicial | null;
  },

  async criar(input: InicialInput, criadoPor: ID | null): Promise<Inicial> {
    const { data, error } = await supabase.from("iniciais").insert({ ...input, status: "pendente", criado_por: criadoPor }).select("*").single();
    if (error) throw erroInicial(error);
    return data as Inicial;
  },

  async atualizar(id: ID, input: Partial<InicialInput> & { status?: Inicial["status"] }): Promise<Inicial> {
    const { data, error } = await supabase.from("iniciais").update(input).eq("id", id).select("*").single();
    if (error) throw erroInicial(error);
    return data as Inicial;
  },
};
