import { mensagemDeErro } from "./erros";

export const TAMANHO_BLOCO = 1000;

export async function buscarTodasAsLinhas<T>(
  consultar: (inicio: number, fim: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T[]> {
  const linhas: T[] = [];
  let inicio = 0;

  while (true) {
    const resposta = await consultar(inicio, inicio + TAMANHO_BLOCO - 1);
    if (resposta.error) throw new Error(mensagemDeErro(resposta.error));
    const bloco = (resposta.data ?? []) as T[];
    linhas.push(...bloco);
    if (bloco.length < TAMANHO_BLOCO) return linhas;
    inicio += TAMANHO_BLOCO;
  }
}
