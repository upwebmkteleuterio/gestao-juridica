export interface Semana {
  inicio: string;
  fim: string;
}

const FUSO_SAO_PAULO = "America/Sao_Paulo";

function dataEmSaoPaulo(referencia: Date): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_SAO_PAULO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(referencia);
  const obter = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value ?? "";
  return `${obter("year")}-${obter("month")}-${obter("day")}`;
}

function deslocarData(data: string, dias: number): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

function instanteInicio(data: string): string {
  return `${data}T00:00:00-03:00`;
}

export function obterSemana(referencia: Date): Semana {
  const data = dataEmSaoPaulo(referencia);
  const [ano, mes, dia] = data.split("-").map(Number);
  const diaDaSemana = new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
  const inicio = deslocarData(data, -diaDaSemana);
  return { inicio: instanteInicio(inicio), fim: instanteInicio(deslocarData(inicio, 7)) };
}

export function semanaAnterior(semana: Semana): Semana {
  const inicio = deslocarData(semana.inicio.slice(0, 10), -7);
  return { inicio: instanteInicio(inicio), fim: instanteInicio(semana.inicio.slice(0, 10)) };
}

export function proximaSemana(semana: Semana): Semana {
  const inicio = semana.fim.slice(0, 10);
  return { inicio: semana.fim, fim: instanteInicio(deslocarData(inicio, 7)) };
}

export function rotuloSemana(semana: Semana): string {
  const inicio = semana.inicio.slice(0, 10).split("-").reverse().join("/");
  const sabado = deslocarData(semana.fim.slice(0, 10), -1).split("-").reverse().join("/");
  return `${inicio} a ${sabado}`;
}

export function dataArquivoSemana(instante: string, dias = 0): string {
  return deslocarData(instante.slice(0, 10), dias);
}
