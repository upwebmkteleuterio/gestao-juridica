import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  CriterioDistribuicao,
  FiltroIntimacoes,
  ID,
  QualidadeSala,
  StatusInicial,
  UrgenciaEsteira,
} from "@/types";

export type Tema = "light" | "dark";

export interface FiltroEsteira {
  responsavelId: ID | null;
  urgencia: UrgenciaEsteira;
}

export type AbaEsteira = "pipeline" | "arquivados";

export interface FiltroIniciais {
  responsavelId: ID | null;
  status: StatusInicial | "todas";
  busca: string;
}

export type AbaIniciais = "iniciais" | "tudo";

interface UiState {
  /* Preferências persistidas */
  tema: Tema;
  sidebarRecolhida: boolean;
  filtrosPainel: FiltroIntimacoes;
  filtroEsteira: FiltroEsteira;
  abaEsteira: AbaEsteira;
  filtroIniciais: FiltroIniciais;
  abaIniciais: AbaIniciais;
  criterioDistribuicao: CriterioDistribuicao;
  qualidadeSala: QualidadeSala;
  scrollPorRota: Record<string, number>;
  rascunhoPrazoManual: Record<string, unknown>;
  /** Evita reaplicar as preferências padrão a cada abertura. */
  preferenciasIniciadas: boolean;
  /** Evita reaplicar o escopo padrão da Esteira a cada abertura. */
  esteiraIniciada: boolean;
  iniciaisIniciada: boolean;
  /** Modais/ painéis usados como rotas (controle auxiliar). */
  modalAberto: string | null;
  painelLateral: { tipo: string | null; id: ID | null };

  /* Ações */
  setTema: (tema: Tema) => void;
  alternarTema: () => void;
  alternarSidebar: () => void;
  setSidebarRecolhida: (recolhida: boolean) => void;
  setFiltrosPainel: (filtros: Partial<FiltroIntimacoes>) => void;
  limparFiltrosPainel: () => void;
  setFiltroEsteira: (filtro: Partial<FiltroEsteira>) => void;
  setAbaEsteira: (aba: AbaEsteira) => void;
  setFiltroIniciais: (filtro: Partial<FiltroIniciais>) => void;
  setAbaIniciais: (abaIniciais: AbaIniciais) => void;
  setCriterioDistribuicao: (criterio: CriterioDistribuicao) => void;
  setQualidadeSala: (qualidade: QualidadeSala) => void;
  registrarScroll: (rota: string, posicao: number) => void;
  setRascunhoPrazoManual: (rascunho: Record<string, unknown>) => void;
  limparRascunhoPrazoManual: () => void;
  marcarPreferenciasIniciadas: () => void;
  marcarEsteiraIniciada: () => void;
  marcarIniciaisIniciada: () => void;
  abrirModal: (nome: string | null) => void;
  abrirPainelLateral: (tipo: string | null, id?: ID | null) => void;
}

const FILTROS_INICIAIS: FiltroIntimacoes = {
  busca: "",
  tribunal: "",
  disponibilizacaoDe: "",
  disponibilizacaoAte: "",
  apenasMinhaPauta: false,
  apenasArquivadas: false,
  mostrarTodas: false,
  tipoNumeracao: "todos",
  advogadoId: null,
};

const FILTRO_INICIAIS: FiltroIniciais = { responsavelId: null, status: "todas", busca: "" };
const URGENCIAS_ESTEIRA: UrgenciaEsteira[] = ["todos", "criticos", "hoje", "semana", "em_dia"];

function normalizarFiltroEsteira(valor: unknown): FiltroEsteira {
  const salvo = valor && typeof valor === "object" ? valor as Partial<FiltroEsteira> : {};
  const responsavelId = salvo.responsavelId;
  const idValido = typeof responsavelId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(responsavelId);
  return {
    responsavelId: idValido ? responsavelId : null,
    urgencia: URGENCIAS_ESTEIRA.includes(salvo.urgencia as UrgenciaEsteira) ? salvo.urgencia as UrgenciaEsteira : "todos",
  };
}

function normalizarFiltroIniciais(valor: unknown): FiltroIniciais {
  const salvo = valor && typeof valor === "object" ? valor as Partial<FiltroIniciais> : {};
  const responsavelId = salvo.responsavelId;
  const idValido = typeof responsavelId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(responsavelId);
  const status = salvo.status === "pendente" || salvo.status === "protocolada" || salvo.status === "todas" ? salvo.status : "todas";
  return { responsavelId: idValido ? responsavelId : null, status, busca: typeof salvo.busca === "string" ? salvo.busca : "" };
}

/**
 * Estado de interface global com persistência: tema, filtros, posição de
 * rolagem e rascunhos. Fechar o navegador não perde o contexto do usuário.
 */
export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      tema: "light",
      sidebarRecolhida: false,
      filtrosPainel: FILTROS_INICIAIS,
      filtroEsteira: { responsavelId: null, urgencia: "todos" },
      abaEsteira: "pipeline",
      filtroIniciais: FILTRO_INICIAIS,
      abaIniciais: "iniciais",
      criterioDistribuicao: "igualitario",
      qualidadeSala: "auto",
      scrollPorRota: {},
      rascunhoPrazoManual: {},
      preferenciasIniciadas: false,
      esteiraIniciada: false,
      iniciaisIniciada: false,
      modalAberto: null,
      painelLateral: { tipo: null, id: null },

      setTema: (tema) => set({ tema }),
      alternarTema: () => set({ tema: get().tema === "dark" ? "light" : "dark" }),
      alternarSidebar: () => set({ sidebarRecolhida: !get().sidebarRecolhida }),
      setSidebarRecolhida: (sidebarRecolhida) => set({ sidebarRecolhida }),
      setFiltrosPainel: (filtros) =>
        set({ filtrosPainel: { ...get().filtrosPainel, ...filtros } }),
      limparFiltrosPainel: () => set({ filtrosPainel: FILTROS_INICIAIS }),
      setFiltroEsteira: (filtro) =>
        set({ filtroEsteira: { ...get().filtroEsteira, ...filtro } }),
      setAbaEsteira: (abaEsteira) => set({ abaEsteira }),
      setFiltroIniciais: (filtro) =>
        set({ filtroIniciais: { ...get().filtroIniciais, ...filtro } }),
      setAbaIniciais: (abaIniciais) => set({ abaIniciais }),
      setCriterioDistribuicao: (criterioDistribuicao) =>
        set({ criterioDistribuicao }),
      setQualidadeSala: (qualidadeSala) => set({ qualidadeSala }),
      registrarScroll: (rota, posicao) =>
        set({ scrollPorRota: { ...get().scrollPorRota, [rota]: posicao } }),
      setRascunhoPrazoManual: (rascunhoPrazoManual) => set({ rascunhoPrazoManual }),
      limparRascunhoPrazoManual: () => set({ rascunhoPrazoManual: {} }),
      marcarPreferenciasIniciadas: () => set({ preferenciasIniciadas: true }),
      marcarEsteiraIniciada: () => set({ esteiraIniciada: true }),
      marcarIniciaisIniciada: () => set({ iniciaisIniciada: true }),
      abrirModal: (modalAberto) => set({ modalAberto }),
      abrirPainelLateral: (tipo, id = null) =>
        set({ painelLateral: { tipo, id } }),
    }),
    {
      name: "mg-gestao-juridica:ui",
      partialize: (estado) => ({
        tema: estado.tema,
        sidebarRecolhida: estado.sidebarRecolhida,
        filtrosPainel: estado.filtrosPainel,
        filtroEsteira: estado.filtroEsteira,
        abaEsteira: estado.abaEsteira,
        filtroIniciais: estado.filtroIniciais,
        abaIniciais: estado.abaIniciais,
        criterioDistribuicao: estado.criterioDistribuicao,
        qualidadeSala: estado.qualidadeSala,
        scrollPorRota: estado.scrollPorRota,
        rascunhoPrazoManual: estado.rascunhoPrazoManual,
        preferenciasIniciadas: estado.preferenciasIniciadas,
        esteiraIniciada: estado.esteiraIniciada,
        iniciaisIniciada: estado.iniciaisIniciada,
      }),
      merge: (persistido, estadoAtual) => {
        const salvo = persistido as Partial<UiState> | undefined;
        const filtroSalvo = salvo?.filtroEsteira as unknown;
        const formatoAntigo = !filtroSalvo || typeof filtroSalvo !== "object" || !("responsavelId" in filtroSalvo);
        return {
          ...estadoAtual,
          ...(salvo ?? {}),
          /* Recortes salvos por versões anteriores não trazem campos novos. */
          filtrosPainel: { ...FILTROS_INICIAIS, ...(salvo?.filtrosPainel ?? {}) },
          filtroEsteira: normalizarFiltroEsteira(filtroSalvo),
          abaEsteira: salvo?.abaEsteira === "arquivados" ? "arquivados" : "pipeline",
          filtroIniciais: normalizarFiltroIniciais(salvo?.filtroIniciais),
          abaIniciais: salvo?.abaIniciais === "tudo" ? "tudo" : "iniciais",
          qualidadeSala: salvo?.qualidadeSala === "maxima" || salvo?.qualidadeSala === "normal" || salvo?.qualidadeSala === "baixa" ? salvo.qualidadeSala : "auto",
          iniciaisIniciada: salvo?.iniciaisIniciada ?? estadoAtual.iniciaisIniciada,
          esteiraIniciada: formatoAntigo ? false : salvo?.esteiraIniciada ?? estadoAtual.esteiraIniciada,
        };
      },
    },
  ),
);
